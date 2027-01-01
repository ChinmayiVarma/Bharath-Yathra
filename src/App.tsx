import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ArrowRight, Compass, RotateCcw, AlertCircle, AlertTriangle } from 'lucide-react';
import type {
  AlertModerationHistoryEntry,
  Category,
  Destination,
  ExplorerProgress,
  FieldNote,
  FieldNoteAuthorKind,
  Flashcard,
  QuizQuestion,
  Region,
  SafetyAlert,
} from './types';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS } from './data/learning';
import { fetchLearningContent } from './services/learningService';
import { fetchApprovedDestinations } from './services/destinationService';
import {
  DEFAULT_REWARD_CONFIGS,
  fetchAdminCreditsOverview,
  fetchUserCreditsState,
  moderateContributionSubmission,
  reverseCreditTransaction,
  submitContributionForReview,
  submitQuizForCredits,
  type QuizCreditSubmitResult,
  type UserCreditsState,
} from './services/creditsService';
import { YathraCreditsWallet } from './components/YathraCreditsWallet';
import {
  signOutAdminFromSupabase,
} from './services/adminAuthService';
import {
  applySignupPreservation,
  fetchAuthenticatedUserAccountResult,
  getDefaultRoleForAccount,
  isDemoOtpAllowed,
  resolveDashboardGuard,
  sanitizeLocalPrototypeAccount,
  updateAuthenticatedUserProfile,
  type SignupProfileHints,
} from './services/publicAuthService';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type {
  AppScreen,
  CreditTransaction,
  DbContributionSubmission,
  DestinationSubmission,
  GovtAdminRequest,
  ReviewModerationHistoryEntry,
  ReviewSubmission,
  RoleCategory,
  SubmissionStatus,
  UserAccount,
  VerificationFlowKind,
} from './types/rbac';
import { INITIAL_DESTINATIONS, INITIAL_SAFETY_ALERTS } from './data/destinations';
import {
  DEMO_SANDBOX_ADMIN,
  INITIAL_GOVT_REQUESTS,
  INITIAL_REVIEWS,
  INITIAL_SUBMISSIONS,
} from './data/rbacSeed';
import {
  deduplicateById,
  hasStorageKey,
  isRecord,
  persistMultipleJson,
  safeLoadArrayRecovering,
  safeLoadJson,
  safeRemoveKey,
  safeSaveJson,
} from './utils/storage';
import {
  canAccessDashboardRole,
  canEditSubmission,
  canManageFieldNote,
  canManageGovtAdmins,
  canModerateAlert,
  canModerateDestination,
  canModerateOwnSubmission,
  canModerateReview,
  canSubmitAlert,
  canSubmitDestination,
  canTransitionAlertStatus,
  canTransitionReviewStatus,
  canTransitionSubmissionStatus,
  createEntityId,
  hasAuthorityImpersonation,
  hasDuplicateDestination,
  isAuthorizedAdmin,
  isSimulatedDemoAccount,
  isMeaningfulEvidence,
  isMeaningfulText,
  isSuperAdmin,
  normalizeIndianState,
  nowIso,
  validateAlertExpiry,
  validateIndianCoordinates,
} from './utils/permissions';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { AtlasMapView } from './components/AtlasMapView';
import { SafetyView } from './components/SafetyView';
import { LearnView } from './components/LearnView';
import { DestinationDrawer } from './components/DestinationDrawer';
import { ContributeModal } from './components/ContributeModal';
import { AuthModal } from './components/AuthModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { VerificationModal } from './components/VerificationModal';
import { RoleHubModal } from './components/RoleHubModal';
import { RoleDashboardHeader } from './components/RoleDashboardHeader';
import { StudentDashboard } from './components/StudentDashboard';
import { ContributorDashboard } from './components/ContributorDashboard';
import { ReviewerDashboard } from './components/ReviewerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { ConfirmDialog } from './components/ConfirmDialog';

// Versioned localStorage keys for non-sensitive prototype persistence (NOT a secure database)
const STORAGE_DESTS = 'bharath_yathra_destinations_v3';
const STORAGE_ALERTS = 'bharath_yathra_alerts_v3';
const STORAGE_PROGRESS_BY_USER = 'bharath_yathra_progress_by_user_v3';
const STORAGE_ACCOUNTS = 'bharath_yathra_accounts_v3';
const STORAGE_SESSION = 'bharath_yathra_session_user_id_v3';
const STORAGE_SUBS = 'bharath_yathra_submissions_v3';
const STORAGE_REVIEWS = 'bharath_yathra_reviews_v3';
const STORAGE_GOVT = 'bharath_yathra_govt_requests_v3';
const STORAGE_UI_STATE = 'bharath_yathra_ui_state_v1';
const DEMO_OTP_SESSION_KEY = 'bharath_yathra_demo_otp_session_v1';

function loadSanitizedDemoOtpSession(): UserAccount | null {
  if (!isDemoOtpAllowed()) return null;
  try {
    const raw = window.localStorage.getItem(DEMO_OTP_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as UserAccount;
    if (typeof candidate.id !== 'string' || typeof candidate.email !== 'string') return null;
    const sanitized = sanitizeLocalPrototypeAccount(candidate);
    return isSimulatedDemoAccount(sanitized) ? sanitized : null;
  } catch {
    return null;
  }
}

function saveDemoOtpSession(account: UserAccount): void {
  if (!isDemoOtpAllowed() || !isSimulatedDemoAccount(account)) {
    clearDemoOtpSession();
    return;
  }
  try {
    window.localStorage.setItem(
      DEMO_OTP_SESSION_KEY,
      JSON.stringify(sanitizeLocalPrototypeAccount(account)),
    );
  } catch {
    // Ignore storage errors in staging prototype mode
  }
}

function clearDemoOtpSession(): void {
  try {
    window.localStorage.removeItem(DEMO_OTP_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

// Legacy v2 keys used strictly for non-destructive one-time migration
const LEGACY_PROGRESS_V2 = 'bharath_yathra_progress_v2';
const LEGACY_ACCOUNTS_V2 = 'bharath_yathra_accounts_v2';
const LEGACY_DESTS_V2 = 'bharath_yathra_destinations_v2';
const LEGACY_SUBS_V2 = 'bharath_yathra_submissions_v2';
const LEGACY_REVIEWS_V2 = 'bharath_yathra_reviews_v2';
const LEGACY_GOVT_V2 = 'bharath_yathra_govt_requests_v2';

const GUEST_PROGRESS_KEY = 'guest';

const DEFAULT_PROGRESS: ExplorerProgress = {
  xp: 0,
  streak: 0,
  firstAttemptCorrectIds: [],
  firstAttemptWrongIds: [],
  answeredQuizIds: [],
  completedQuizIds: [],
  bookmarks: [],
  rewardedBookmarkIds: [],
  verifiedIds: [],
  safetyChecksRun: 0,
  rewardedSafetyCheckDestIds: [],
  rewardedNoteDestIds: [],
  rewardedReviewDestIds: [],
  rewardedSubmissionIds: [],
  contributionsCount: 0,
  reviewedFlashcardIds: [],
};

function isValidStatus(value: unknown): value is SubmissionStatus {
  return (
    value === 'Pending Review' ||
    value === 'Approved' ||
    value === 'Rejected' ||
    value === 'Changes Requested'
  );
}

function isDestinationItem(item: unknown): item is Destination {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.name === 'string' &&
    typeof item.state === 'string' &&
    isRecord(item.coordinates) &&
    typeof item.coordinates.lat === 'number' &&
    Number.isFinite(item.coordinates.lat) &&
    typeof item.coordinates.lon === 'number' &&
    Number.isFinite(item.coordinates.lon) &&
    isRecord(item.safety)
  );
}

function isAlertItem(item: unknown): item is SafetyAlert {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.destinationId === 'string' &&
    typeof item.title === 'string' &&
    typeof item.detail === 'string' &&
    typeof item.state === 'string' &&
    typeof item.submittedById === 'string' &&
    (item.sourceType === 'sample' || item.sourceType === 'community' || item.sourceType === 'official_demo') &&
    (item.status === 'Pending Review' || item.status === 'Approved' || item.status === 'Rejected')
  );
}

function isAccountItem(item: unknown): item is UserAccount {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    item.id !== DEMO_SANDBOX_ADMIN.id &&
    typeof item.email === 'string' &&
    typeof item.name === 'string' &&
    isRecord(item.roles) &&
    isRecord(item.verifications)
  );
}

function isSubmissionItem(item: unknown): item is DestinationSubmission {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.state === 'string' &&
    typeof item.submittedById === 'string' &&
    typeof item.lat === 'number' &&
    Number.isFinite(item.lat) &&
    typeof item.lon === 'number' &&
    Number.isFinite(item.lon) &&
    isValidStatus(item.status)
  );
}

function isReviewItem(item: unknown): item is ReviewSubmission {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.destinationId === 'string' &&
    typeof item.authorId === 'string' &&
    typeof item.comment === 'string' &&
    typeof item.rating === 'number' &&
    item.rating >= 1 &&
    item.rating <= 5 &&
    isValidStatus(item.status)
  );
}

function isGovtRequestItem(item: unknown): item is GovtAdminRequest {
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    (item.userId === null || typeof item.userId === 'string') &&
    typeof item.officialEmail === 'string' &&
    typeof item.jurisdiction === 'string' &&
    (item.status === 'Pending Approval' ||
      item.status === 'Approved' ||
      item.status === 'Rejected' ||
      item.status === 'Revoked')
  );
}

function isProgressObject(val: unknown): val is ExplorerProgress {
  return (
    isRecord(val) &&
    typeof val.xp === 'number' &&
    typeof val.streak === 'number' &&
    Array.isArray(val.completedQuizIds) &&
    Array.isArray(val.bookmarks) &&
    Array.isArray(val.verifiedIds)
  );
}

function isStringOrNull(val: unknown): val is string | null {
  return val === null || typeof val === 'string';
}

interface PersistedUiState {
  screen: AppScreen;
  activeRole: RoleCategory;
}

const DEFAULT_UI_STATE: PersistedUiState = {
  screen: 'home',
  activeRole: 'traveller',
};

function isValidAppScreen(value: unknown): value is AppScreen {
  return (
    value === 'home' ||
    value === 'explore' ||
    value === 'map' ||
    value === 'safety' ||
    value === 'learn' ||
    value === 'dashboard'
  );
}

function isValidRoleCategory(value: unknown): value is RoleCategory {
  return (
    value === 'student' ||
    value === 'traveller' ||
    value === 'contributor' ||
    value === 'reviewer' ||
    value === 'admin'
  );
}

function isPersistedUiState(value: unknown): value is PersistedUiState {
  return (
    isRecord(value) &&
    isValidAppScreen(value.screen) &&
    isValidRoleCategory(value.activeRole)
  );
}

function getDefaultDashboardRole(user: UserAccount): RoleCategory {
  if (canAccessDashboardRole(user, 'admin')) return 'admin';
  if (canAccessDashboardRole(user, 'contributor')) return 'contributor';
  if (canAccessDashboardRole(user, 'reviewer')) return 'reviewer';
  if (canAccessDashboardRole(user, 'student')) return 'student';
  return 'traveller';
}

function resolveRestoredUiState(
  stored: PersistedUiState,
  user: UserAccount | null,
): PersistedUiState {
  if (!user) {
    return {
      screen: stored.screen === 'dashboard' ? 'home' : stored.screen,
      activeRole: 'traveller',
    };
  }

  return {
    screen: stored.screen,
    activeRole: canAccessDashboardRole(user, stored.activeRole)
      ? stored.activeRole
      : getDefaultDashboardRole(user),
  };
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string')));
}

function normalizeLoadedProgress(raw?: Partial<ExplorerProgress> | null): ExplorerProgress {
  if (!raw) return { ...DEFAULT_PROGRESS };
  return {
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    streak: typeof raw.streak === 'number' && Number.isFinite(raw.streak) ? Math.max(0, raw.streak) : 0,
    firstAttemptCorrectIds: toStringArray(raw.firstAttemptCorrectIds),
    firstAttemptWrongIds: toStringArray(raw.firstAttemptWrongIds),
    answeredQuizIds: toStringArray(raw.answeredQuizIds ?? raw.completedQuizIds),
    completedQuizIds: toStringArray(raw.completedQuizIds),
    bookmarks: toStringArray(raw.bookmarks),
    rewardedBookmarkIds: toStringArray(raw.rewardedBookmarkIds ?? raw.bookmarks),
    verifiedIds: toStringArray(raw.verifiedIds),
    safetyChecksRun:
      typeof raw.safetyChecksRun === 'number' && Number.isFinite(raw.safetyChecksRun)
        ? Math.max(0, raw.safetyChecksRun)
        : 0,
    rewardedSafetyCheckDestIds: toStringArray(raw.rewardedSafetyCheckDestIds),
    rewardedNoteDestIds: toStringArray(raw.rewardedNoteDestIds),
    rewardedReviewDestIds: toStringArray(raw.rewardedReviewDestIds),
    rewardedSubmissionIds: toStringArray(raw.rewardedSubmissionIds),
    contributionsCount:
      typeof raw.contributionsCount === 'number' && Number.isFinite(raw.contributionsCount)
        ? Math.max(0, raw.contributionsCount)
        : 0,
    reviewedFlashcardIds: toStringArray(raw.reviewedFlashcardIds),
  };
}

function isProgressMap(val: unknown): val is Record<string, ExplorerProgress> {
  return isRecord(val);
}

function normalizeFieldNote(raw: unknown): FieldNote | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.text !== 'string') return null;
  const authorKindRaw = raw.authorKind;
  let authorKind: FieldNoteAuthorKind = 'legacy';
  let authorId: string | null = null;
  if (
    authorKindRaw === 'account' &&
    typeof raw.authorId === 'string' &&
    raw.authorId.length > 0
  ) {
    authorKind = 'account';
    authorId = raw.authorId;
  } else if (authorKindRaw === 'guest' || authorKindRaw === 'sample' || authorKindRaw === 'legacy') {
    authorKind = authorKindRaw;
    authorId = null;
  }
  return {
    id: raw.id,
    authorId,
    authorKind,
    author: typeof raw.author === 'string' && raw.author.trim() ? raw.author : 'Legacy Note',
    date: typeof raw.date === 'string' ? raw.date : 'Earlier date',
    text: raw.text,
    helpful: typeof raw.helpful === 'number' && Number.isFinite(raw.helpful) ? Math.max(0, raw.helpful) : 0,
    editedAt: typeof raw.editedAt === 'string' ? raw.editedAt : undefined,
  };
}

function normalizeLoadedDestinations(raw: Destination[]): Destination[] {
  const seedMap = new Map(INITIAL_DESTINATIONS.map((d) => [d.id, d]));

  return deduplicateById(raw).map((d) => {
    const seed = seedMap.get(d.id);
    const seedNoteIds = new Set((seed?.fieldNotes ?? []).map((n) => n.id));
    const migratedNotes: FieldNote[] = Array.isArray(d.fieldNotes)
      ? d.fieldNotes
          .map((n) => {
            const norm = normalizeFieldNote(n);
            if (!norm) return null;
            if (norm.authorKind === 'legacy' && seedNoteIds.has(norm.id)) {
              return { ...norm, authorKind: 'sample' as const, authorId: null };
            }
            return norm;
          })
          .filter((n): n is FieldNote => n !== null)
      : [];
    return {
      ...d,
      district: d.district || seed?.district || 'Not specified',
      image: seed?.image ?? d.image,
      isGeneratedIllustration:
        typeof d.isGeneratedIllustration === 'boolean'
          ? d.isGeneratedIllustration
          : seed?.isGeneratedIllustration,
      imageCaption: seed?.imageCaption ?? d.imageCaption,
      isSampleData: typeof d.isSampleData === 'boolean' ? d.isSampleData : seed?.isSampleData ?? false,
      fieldNotes: migratedNotes,
      safety: {
        ...d.safety,
        safetyVerified: typeof d.safety.safetyVerified === 'boolean' ? d.safety.safetyVerified : false,
        overall: typeof d.safety.overall === 'number' ? d.safety.overall : null,
        daylight: typeof d.safety.daylight === 'number' ? d.safety.daylight : null,
        soloComfort: typeof d.safety.soloComfort === 'number' ? d.safety.soloComfort : null,
        connectivity: typeof d.safety.connectivity === 'number' ? d.safety.connectivity : null,
        medicalAccess: typeof d.safety.medicalAccess === 'number' ? d.safety.medicalAccess : null,
        advisories: Array.isArray(d.safety.advisories) ? d.safety.advisories : [],
      },
    };
  });
}

function loadInitialPrototypeState() {
  const warnings: string[] = [];

  const destsKey = hasStorageKey(STORAGE_DESTS)
    ? STORAGE_DESTS
    : hasStorageKey(LEGACY_DESTS_V2)
      ? LEGACY_DESTS_V2
      : STORAGE_DESTS;
  const destsRes = safeLoadArrayRecovering(destsKey, INITIAL_DESTINATIONS, isDestinationItem);
  if (destsRes.warning) warnings.push(destsRes.warning);

  const alertsRes = safeLoadArrayRecovering(STORAGE_ALERTS, INITIAL_SAFETY_ALERTS, isAlertItem);
  if (alertsRes.warning) warnings.push(alertsRes.warning);

  const progressRes = safeLoadJson<Record<string, ExplorerProgress>>(
    STORAGE_PROGRESS_BY_USER,
    {},
    isProgressMap,
  );
  if (progressRes.warning) warnings.push(progressRes.warning);

  const normalizedProgressMap: Record<string, ExplorerProgress> = {};
  let skippedProgressEntries = 0;
  for (const [key, value] of Object.entries(progressRes.value)) {
    if (isProgressObject(value)) {
      normalizedProgressMap[key] = normalizeLoadedProgress(value);
    } else {
      skippedProgressEntries += 1;
    }
  }
  if (skippedProgressEntries > 0) {
    warnings.push(
      `Skipped ${skippedProgressEntries} malformed progress profile${skippedProgressEntries === 1 ? '' : 's'} in "${STORAGE_PROGRESS_BY_USER}".`,
    );
  }

  // Safe one-time migration of legacy global progress into the isolated 'guest' bucket
  // (never leaks legacy unowned progress into a registered user account).
  if (!normalizedProgressMap[GUEST_PROGRESS_KEY] && hasStorageKey(LEGACY_PROGRESS_V2)) {
    const legacyProgressRes = safeLoadJson<ExplorerProgress | null>(
      LEGACY_PROGRESS_V2,
      null,
      (val): val is ExplorerProgress | null => val === null || isProgressObject(val),
    );
    if (legacyProgressRes.value) {
      normalizedProgressMap[GUEST_PROGRESS_KEY] = normalizeLoadedProgress(legacyProgressRes.value);
      warnings.push(
        'Migrated legacy saved progress into the isolated Guest profile to prevent cross-account data exposure.',
      );
    } else if (legacyProgressRes.warning) {
      warnings.push(legacyProgressRes.warning);
    }
  }

  const accountsKey = hasStorageKey(STORAGE_ACCOUNTS)
    ? STORAGE_ACCOUNTS
    : hasStorageKey(LEGACY_ACCOUNTS_V2)
      ? LEGACY_ACCOUNTS_V2
      : STORAGE_ACCOUNTS;
  const accountsRes = safeLoadArrayRecovering(accountsKey, [] as UserAccount[], isAccountItem);
  if (accountsRes.warning) warnings.push(accountsRes.warning);

  // Ensure legacy localStorage credential keys are never retained
  safeRemoveKey('bharath_yathra_credentials_v3');
  safeRemoveKey('bharath_yathra_credentials_v2');

  const sessionRes = safeLoadJson<string | null>(STORAGE_SESSION, null, isStringOrNull);
  if (sessionRes.warning) warnings.push(sessionRes.warning);

  const uiStateRes = safeLoadJson<PersistedUiState>(
    STORAGE_UI_STATE,
    DEFAULT_UI_STATE,
    isPersistedUiState,
  );
  if (uiStateRes.warning) warnings.push(uiStateRes.warning);

  const supabaseActive = isSupabaseConfigured();
  const demoSessionUser =
    supabaseActive && isDemoOtpAllowed() ? loadSanitizedDemoOtpSession() : null;
  const accounts = supabaseActive
    ? []
    : deduplicateById(accountsRes.value).map(sanitizeLocalPrototypeAccount);
  const effectiveSessionId = supabaseActive
    ? demoSessionUser?.id ?? null
    : sessionRes.value && sessionRes.value !== DEMO_SANDBOX_ADMIN.id
      ? sessionRes.value
      : null;
  const initialUser: UserAccount | null = supabaseActive
    ? demoSessionUser
    : effectiveSessionId
      ? accounts.find((a) => a.id === effectiveSessionId) ?? null
      : null;
  const restoredUiState =
    supabaseActive && !demoSessionUser
      ? {
          screen: uiStateRes.value.screen,
          activeRole: uiStateRes.value.activeRole,
        }
      : resolveRestoredUiState(uiStateRes.value, initialUser);

  const subsKey = hasStorageKey(STORAGE_SUBS)
    ? STORAGE_SUBS
    : hasStorageKey(LEGACY_SUBS_V2)
      ? LEGACY_SUBS_V2
      : STORAGE_SUBS;
  const subsRes = safeLoadArrayRecovering(subsKey, INITIAL_SUBMISSIONS, isSubmissionItem);
  if (subsRes.warning) warnings.push(subsRes.warning);

  const reviewsKey = hasStorageKey(STORAGE_REVIEWS)
    ? STORAGE_REVIEWS
    : hasStorageKey(LEGACY_REVIEWS_V2)
      ? LEGACY_REVIEWS_V2
      : STORAGE_REVIEWS;
  const reviewsRes = safeLoadArrayRecovering(reviewsKey, INITIAL_REVIEWS, isReviewItem);
  if (reviewsRes.warning) warnings.push(reviewsRes.warning);

  const govtKey = hasStorageKey(STORAGE_GOVT)
    ? STORAGE_GOVT
    : hasStorageKey(LEGACY_GOVT_V2)
      ? LEGACY_GOVT_V2
      : STORAGE_GOVT;
  const govtRes = safeLoadArrayRecovering(govtKey, INITIAL_GOVT_REQUESTS, isGovtRequestItem);
  if (govtRes.warning) warnings.push(govtRes.warning);

  const destinations =
    destsRes.value.length > 0 ? normalizeLoadedDestinations(destsRes.value) : INITIAL_DESTINATIONS;

  return {
    destinations,
    alerts: deduplicateById(
      alertsRes.value.map((a) => ({
        ...a,
        moderationHistory: Array.isArray(a.moderationHistory) ? a.moderationHistory : [],
      })),
    ),
    progressByUser: normalizedProgressMap,
    accounts,
    sessionUserId: effectiveSessionId,
    screen: restoredUiState.screen,
    activeRole: restoredUiState.activeRole,
    submissions: deduplicateById(
      subsRes.value.map((s) => ({
        ...s,
        district: s.district || 'Not specified',
        mediaAuthenticated: false as const,
        history: Array.isArray(s.history) ? s.history : [],
      })),
    ),
    reviews: deduplicateById(
      reviewsRes.value.map((r) => {
        const hasEvidence = Boolean(r.evidenceSummary && r.evidenceSummary.trim().length > 0);
        const rawEvidenceStatus: string | undefined = r.evidenceStatus;
        const migratedEvidenceStatus: 'none' | 'submitted' | 'moderator_reviewed' =
          rawEvidenceStatus === 'moderator_reviewed' || rawEvidenceStatus === 'submitted' || rawEvidenceStatus === 'none'
            ? rawEvidenceStatus
            : hasEvidence
              ? 'submitted'
              : 'none';
        return {
          ...r,
          evidenceStatus: hasEvidence ? migratedEvidenceStatus : 'none',
          evidenceAuthenticated: false as const,
          history: Array.isArray(r.history) ? r.history : [],
        };
      }),
    ),
    govtRequests: deduplicateById(govtRes.value),
    warnings,
  };
}

function getTodayIso(): string {
  return new Date().toISOString().split('T')[0];
}

const VALID_ROLES: readonly RoleCategory[] = [
  'student',
  'traveller',
  'contributor',
  'reviewer',
  'admin',
];

function buildRouteHash(screen: AppScreen, role: RoleCategory): string {
  if (screen === 'dashboard') {
    return `#/dashboard/${role}`;
  }
  return `#/${screen}`;
}

function parseRouteHash(hash: string): { screen: AppScreen; role?: RoleCategory } | null {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!cleaned) return null;
  const parts = cleaned.split('/').filter(Boolean);
  const head = parts[0];
  if (head === 'home' || head === 'explore' || head === 'map' || head === 'safety' || head === 'learn') {
    return { screen: head };
  }
  if (head === 'dashboard') {
    const maybeRole = parts[1] as RoleCategory | undefined;
    return {
      screen: 'dashboard',
      role: maybeRole && VALID_ROLES.includes(maybeRole) ? maybeRole : undefined,
    };
  }
  return null;
}

export function App() {
  const [initialState] = useState(() => loadInitialPrototypeState());

  const [screen, setScreen] = useState<AppScreen>(() => {
    const parsed = typeof window !== 'undefined' ? parseRouteHash(window.location.hash) : null;
    if (parsed) {
      if (parsed.screen === 'dashboard' && !isSupabaseConfigured() && !initialState.sessionUserId) {
        return 'home';
      }
      return parsed.screen;
    }
    return initialState.screen;
  });
  const [activeRole, setActiveRole] = useState<RoleCategory>(() => {
    const parsed = typeof window !== 'undefined' ? parseRouteHash(window.location.hash) : null;
    if (parsed?.role) return parsed.role;
    return initialState.activeRole;
  });
  const [storageWarnings, setStorageWarnings] = useState<string[]>(initialState.warnings);
  const [bannerNotice, setBannerNotice] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const [destinations, setDestinations] = useState<Destination[]>(initialState.destinations);
  const [alerts, setAlerts] = useState<SafetyAlert[]>(initialState.alerts);
  const [progressByUser, setProgressByUser] = useState<Record<string, ExplorerProgress>>(
    initialState.progressByUser,
  );
  const [accounts, setAccounts] = useState<UserAccount[]>(initialState.accounts);
  const [sessionUserId, setSessionUserId] = useState<string | null>(initialState.sessionUserId);
  const [supabaseAdminAccount, setSupabaseAdminAccount] = useState<UserAccount | null>(() =>
    isSupabaseConfigured() && isDemoOtpAllowed() ? loadSanitizedDemoOtpSession() : null,
  );
  const [authHydrating, setAuthHydrating] = useState<boolean>(() => isSupabaseConfigured());
  const [authHydrationError, setAuthHydrationError] = useState<string | null>(null);
  const [retryAuthTick, setRetryAuthTick] = useState(0);
  const pendingSignupRef = useRef<{ userId: string; hints: SignupProfileHints } | null>(null);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [submissions, setSubmissions] = useState<DestinationSubmission[]>(initialState.submissions);
  const [reviews, setReviews] = useState<ReviewSubmission[]>(initialState.reviews);
  const [govtRequests, setGovtRequests] = useState<GovtAdminRequest[]>(initialState.govtRequests);

  const [learningQuestions, setLearningQuestions] = useState<QuizQuestion[]>(() =>
    isSupabaseConfigured() ? [] : QUIZ_QUESTIONS,
  );
  const [learningFlashcards, setLearningFlashcards] = useState<Flashcard[]>(() =>
    isSupabaseConfigured() ? [] : HERITAGE_FLASHCARDS,
  );
  const [learningLoading, setLearningLoading] = useState<boolean>(() => isSupabaseConfigured());
  const [learningError, setLearningError] = useState<string | null>(null);
  const [destinationsLoading, setDestinationsLoading] = useState<boolean>(() => isSupabaseConfigured());
  const [destinationsError, setDestinationsError] = useState<string | null>(null);

  const loadLearningContent = useCallback(async () => {
    setLearningLoading(true);
    setLearningError(null);
    const result = await fetchLearningContent();
    setLearningQuestions(result.questions);
    setLearningFlashcards(result.flashcards);
    setLearningError(result.error);
    setLearningLoading(false);
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured()) {
      void loadLearningContent();
    }
  }, [loadLearningContent]);

  const refreshDestinations = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setDestinationsLoading(true);
    const res = await fetchApprovedDestinations();
    if (res.source === 'supabase') {
      setDestinations(res.destinations);
      setMapSelectedId((prev) => prev ?? res.destinations[0]?.id ?? null);
    }
    setDestinationsError(res.error);
    setDestinationsLoading(false);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    setDestinationsLoading(true);
    void fetchApprovedDestinations().then((res) => {
      if (cancelled) return;
      if (res.source === 'supabase') {
        setDestinations(res.destinations);
        setMapSelectedId((prev) => prev ?? res.destinations[0]?.id ?? null);
      }
      setDestinationsError(res.error);
      setDestinationsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (isSupabaseConfigured()) {
      return supabaseAdminAccount;
    }
    if (!sessionUserId || sessionUserId === DEMO_SANDBOX_ADMIN.id) return null;
    return accounts.find((a) => a.id === sessionUserId) ?? null;
  }, [accounts, sessionUserId, supabaseAdminAccount]);

  const [creditsState, setCreditsState] = useState<UserCreditsState>({
    authoritative: false,
    wallet: null,
    transactions: [],
    quizClaims: [],
    submissions: [],
    rewardConfigs: DEFAULT_REWARD_CONFIGS,
    kycStatus: {
      status: 'not_started',
      provider: null,
      providerReferenceId: null,
      verifiedAt: null,
      bonusAwarded: false,
    },
    error: null,
  });
  const [creditsLoading, setCreditsLoading] = useState(false);
  const [adminCreditSubmissions, setAdminCreditSubmissions] = useState<DbContributionSubmission[]>([]);
  const [adminCreditTransactions, setAdminCreditTransactions] = useState<CreditTransaction[]>([]);

  const refreshCredits = useCallback(async () => {
    if (!currentUser || currentUser.authProvider !== 'supabase') {
      setCreditsState((prev) => ({
        ...prev,
        authoritative: false,
        wallet: null,
        transactions: [],
        quizClaims: [],
        submissions: [],
        kycStatus: {
          status: 'not_started',
          provider: null,
          providerReferenceId: null,
          verifiedAt: null,
          bonusAwarded: false,
        },
        error: null,
      }));
      setAdminCreditSubmissions([]);
      setAdminCreditTransactions([]);
      return;
    }
    setCreditsLoading(true);
    const nextState = await fetchUserCreditsState(currentUser.id);
    setCreditsState(nextState);
    if (isAuthorizedAdmin(currentUser)) {
      const adminOverview = await fetchAdminCreditsOverview();
      setAdminCreditSubmissions(adminOverview.submissions);
      setAdminCreditTransactions(adminOverview.transactions);
    }
    setCreditsLoading(false);
  }, [currentUser]);

  useEffect(() => {
    void refreshCredits();
  }, [refreshCredits]);

  const handleCompleteQuizForCredits = useCallback(
    async (
      destinationId: number | null,
      answersByQuestionId: Record<string, 'A' | 'B' | 'C' | 'D'>,
    ): Promise<QuizCreditSubmitResult | null> => {
      if (!currentUser || currentUser.authProvider !== 'supabase' || isSimulatedDemoAccount(currentUser)) {
        return null;
      }
      const res = await submitQuizForCredits({ destinationId, answersByQuestionId });
      if (res.ok) {
        await refreshCredits();
      }
      return res;
    },
    [currentUser, refreshCredits],
  );

  const handleModerateCreditSubmission = useCallback(
    async (submissionId: string, decision: 'approved' | 'rejected', note: string) => {
      if (isSimulatedDemoAccount(currentUser)) {
        return {
          ok: false,
          error: 'Simulated demo accounts cannot moderate submissions.',
        };
      }
      const res = await moderateContributionSubmission({ submissionId, decision, note });
      if (res.ok) {
        await Promise.all([refreshCredits(), refreshDestinations()]);
      }
      return { ok: res.ok, error: res.error };
    },
    [currentUser, refreshCredits, refreshDestinations],
  );

  const handleReverseCreditTransaction = useCallback(
    async (transactionId: string, reason: string) => {
      if (isSimulatedDemoAccount(currentUser)) {
        return {
          ok: false,
          error: 'Simulated demo accounts cannot reverse credit transactions.',
        };
      }
      const res = await reverseCreditTransaction({ transactionId, reason });
      if (res.ok) {
        await refreshCredits();
      }
      return res;
    },
    [currentUser, refreshCredits],
  );

  const contributionSubmitPendingRef = useRef(false);

  const queueDatabaseContribution = useCallback(
    (
      params: Parameters<typeof submitContributionForReview>[0],
      messages: {
        pending: string;
        success: string;
        failurePrefix: string;
      },
    ) => {
      contributionSubmitPendingRef.current = true;
      showNotice('info', messages.pending);
      void submitContributionForReview(params)
        .then((res) => {
          if (res.ok) {
            void refreshCredits();
            showNotice('success', messages.success);
          } else {
            showNotice('error', `${messages.failurePrefix}: ${res.error ?? 'Unknown error'}.`);
          }
        })
        .catch((err: unknown) => {
          const fallbackMsg =
            err instanceof Error && err.message
              ? err.message
              : 'Unexpected network or server error.';
          showNotice('error', `${messages.failurePrefix}: ${fallbackMsg}`);
        })
        .finally(() => {
          contributionSubmitPendingRef.current = false;
        });
    },
    [refreshCredits],
  );

  const progressKey = currentUser?.id ?? GUEST_PROGRESS_KEY;
  const progress = useMemo(
    () => normalizeLoadedProgress(progressByUser[progressKey]),
    [progressByUser, progressKey],
  );

  // Shared synchronized filters across ExploreView & AtlasMapView
  const [filterQuery, setFilterQuery] = useState('');
  const [filterRegion, setFilterRegion] = useState<'All' | Region>('All');
  const [filterCategory, setFilterCategory] = useState<'All' | Category>('All');
  const [savedOnly, setSavedOnly] = useState(false);

  const handleResetFilters = () => {
    setFilterQuery('');
    setFilterRegion('All');
    setFilterCategory('All');
    setSavedOnly(false);
  };

  // Modals & Drawers
  const [drawerDestId, setDrawerDestId] = useState<string | null>(null);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(
    initialState.destinations[0]?.id ?? null,
  );
  const [contributeOpen, setContributeOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: 'login' | 'signup';
    targetRole: RoleCategory | null;
  }>({ open: false, mode: 'login', targetRole: null });
  const [verificationFlow, setVerificationFlow] = useState<VerificationFlowKind | null>(null);
  const [roleHubOpen, setRoleHubOpen] = useState(false);

  const saveKeyOrReport = (key: string, value: unknown): boolean => {
    const res = safeSaveJson(key, value);
    if (!res.ok) {
      setBannerNotice({ tone: 'error', text: res.error ?? `Failed to save "${key}".` });
      return false;
    }
    return true;
  };

  // Persist non-sensitive prototype state to browser localStorage with explicit error reporting
  useEffect(() => {
    saveKeyOrReport(STORAGE_DESTS, destinations);
  }, [destinations]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_ALERTS, alerts);
  }, [alerts]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_PROGRESS_BY_USER, progressByUser);
  }, [progressByUser]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_ACCOUNTS, accounts);
  }, [accounts]);
  useEffect(() => {
    if (sessionUserId) saveKeyOrReport(STORAGE_SESSION, sessionUserId);
    else safeRemoveKey(STORAGE_SESSION);
  }, [sessionUserId]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_SUBS, submissions);
  }, [submissions]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_REVIEWS, reviews);
  }, [reviews]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_GOVT, govtRequests);
  }, [govtRequests]);
  useEffect(() => {
    saveKeyOrReport(STORAGE_UI_STATE, { screen, activeRole });
  }, [screen, activeRole]);

  // Sync authenticated Supabase user (public or admin) & verify backend roles on load/auth change
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) return;
    let active = true;
    let requestSeq = 0;
    let pendingTimer: number | null = null;

    const clearPendingTimer = () => {
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer);
        pendingTimer = null;
      }
    };

    const clearSupabaseSession = () => {
      setSupabaseAdminAccount((prev) => {
        if (prev) {
          setSessionUserId((currId) => (currId === prev.id ? null : currId));
        }
        return null;
      });
    };

    const hydrateUser = async (
      authUser: Parameters<typeof fetchAuthenticatedUserAccountResult>[1],
      seq: number,
    ) => {
      setAuthHydrating(true);
      const res = await fetchAuthenticatedUserAccountResult(undefined, authUser);
      if (!active || seq !== requestSeq) return;

      if (res.status === 'ok' && res.account) {
        const pending = pendingSignupRef.current;
        const isPendingMatch = pending && pending.userId === res.account.id;
        const merged = isPendingMatch
          ? applySignupPreservation(res.account, pending.hints, true)
          : res.account;
        clearDemoOtpSession();
        setAuthHydrationError(null);
        setSupabaseAdminAccount(merged);
        setSessionUserId(merged.id);
      } else if (res.status === 'error') {
        setAuthHydrationError(
          res.error ?? 'Unable to load your account roles from the database. Please retry.',
        );
      } else {
        setAuthHydrationError(null);
        const demoSession = isDemoOtpAllowed() ? loadSanitizedDemoOtpSession() : null;
        if (demoSession) {
          setSupabaseAdminAccount(demoSession);
          setSessionUserId(demoSession.id);
        } else {
          clearSupabaseSession();
        }
      }
      setAuthHydrating(false);
    };

    const initialSeq = ++requestSeq;
    void hydrateUser(undefined, initialSeq);

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === 'SIGNED_OUT' || !session?.user) {
        requestSeq += 1;
        clearPendingTimer();
        pendingSignupRef.current = null;
        setAuthHydrationError(null);
        setAuthHydrating(false);
        if (event === 'SIGNED_OUT') {
          clearDemoOtpSession();
          clearSupabaseSession();
          return;
        }
        const demoSession = isDemoOtpAllowed() ? loadSanitizedDemoOtpSession() : null;
        if (demoSession) {
          setSupabaseAdminAccount(demoSession);
          setSessionUserId(demoSession.id);
        } else {
          clearSupabaseSession();
        }
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        const nextSeq = ++requestSeq;
        const sessionUser = session.user;
        clearPendingTimer();
        // Defer DB queries outside onAuthStateChange to avoid Supabase v2 auth lock deadlocks
        pendingTimer = window.setTimeout(() => {
          pendingTimer = null;
          if (!active || nextSeq !== requestSeq) return;
          void hydrateUser(sessionUser, nextSeq);
        }, 0);
      }
    });

    return () => {
      active = false;
      requestSeq += 1;
      clearPendingTimer();
      authSub.subscription.unsubscribe();
    };
  }, [retryAuthTick]);

  // Clear stale session ID only after auth hydration has completed
  useEffect(() => {
    if (authHydrating) return;
    if (isSupabaseConfigured()) {
      if (sessionUserId && sessionUserId !== supabaseAdminAccount?.id) {
        setSessionUserId(supabaseAdminAccount?.id ?? null);
      }
      return;
    }
    if (
      sessionUserId &&
      (sessionUserId === DEMO_SANDBOX_ADMIN.id || !accounts.some((a) => a.id === sessionUserId))
    ) {
      setSessionUserId(null);
    }
  }, [authHydrating, sessionUserId, accounts, supabaseAdminAccount]);

  // Guard active role only after Supabase auth hydration completes
  useEffect(() => {
    if (authHydrating || authHydrationError) return;
    const guard = resolveDashboardGuard({
      screen,
      activeRole,
      authHydrating,
      currentUser,
    });
    if (guard.action === 'redirect_home') {
      setScreen('home');
    } else if (guard.action === 'fallback_role' && guard.nextRole) {
      setActiveRole(guard.nextRole);
    }
  }, [screen, currentUser, activeRole, authHydrating, authHydrationError]);

  const showNotice = (tone: 'info' | 'success' | 'error', text: string) => {
    setBannerNotice({ tone, text });
  };

  const activeDrawerDestination = destinations.find((d) => d.id === drawerDestId) ?? null;

  const navigateScreen = (next: AppScreen, nextRole?: RoleCategory) => {
    const resolvedRole = nextRole ?? activeRole;
    if (nextRole) {
      setActiveRole(nextRole);
    }
    setScreen(next);
    if (typeof window !== 'undefined') {
      const targetHash = buildRouteHash(next, resolvedRole);
      if (window.location.hash !== targetHash) {
        window.history.pushState({ screen: next, activeRole: resolvedRole }, '', targetHash);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expectedHash = buildRouteHash(screen, activeRole);
    if (!window.location.hash) {
      window.history.replaceState({ screen, activeRole }, '', expectedHash);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromHistory = () => {
      const parsed = parseRouteHash(window.location.hash);
      if (!parsed) {
        setScreen('home');
        return;
      }
      if (parsed.screen === 'dashboard') {
        if (!currentUser) {
          setScreen('home');
          return;
        }
        if (parsed.role && !canAccessDashboardRole(currentUser, parsed.role)) {
          setScreen('home');
          showNotice('error', 'Access denied: you do not have permission for that workspace.');
          return;
        }
      }
      setScreen(parsed.screen);
      if (parsed.role) {
        setActiveRole(parsed.role);
      }
    };
    window.addEventListener('popstate', syncFromHistory);
    window.addEventListener('hashchange', syncFromHistory);
    return () => {
      window.removeEventListener('popstate', syncFromHistory);
      window.removeEventListener('hashchange', syncFromHistory);
    };
  }, [currentUser]);

  const updateCurrentUser = (updater: (user: UserAccount) => UserAccount) => {
    if (!sessionUserId || sessionUserId === DEMO_SANDBOX_ADMIN.id) return;

    if (isSupabaseConfigured()) {
      setSupabaseAdminAccount((prev) => {
        if (!prev || prev.id !== sessionUserId) return prev;
        const next = updater(prev);
        // Never allow frontend updates to modify privileged roles or jurisdiction
        const safeNext: UserAccount = {
          ...prev,
          name: next.name,
          age: next.age,
          phone: next.phone,
        };
        if (
          safeNext.name !== prev.name ||
          safeNext.age !== prev.age ||
          safeNext.phone !== prev.phone
        ) {
          void updateAuthenticatedUserProfile({
            fullName: safeNext.name,
            age: safeNext.age,
            phone: safeNext.phone,
          }).then((res) => {
            if (!res.ok) {
              showNotice('error', res.error ?? 'Could not save profile changes.');
            }
          });
        }
        return safeNext;
      });
      return;
    }

    setAccounts((prev) =>
      prev.map((a) => (a.id === sessionUserId ? sanitizeLocalPrototypeAccount(updater(a)) : a)),
    );
  };

  const buildNextProgressMap = (
    currentMap: Record<string, ExplorerProgress>,
    key: string,
    updater: (prev: ExplorerProgress) => ExplorerProgress,
  ): Record<string, ExplorerProgress> => {
    const current = normalizeLoadedProgress(currentMap[key]);
    return {
      ...currentMap,
      [key]: updater(current),
    };
  };

  const updateProgressForKey = (
    key: string,
    updater: (prev: ExplorerProgress) => ExplorerProgress,
  ) => {
    setProgressByUser((prev) => buildNextProgressMap(prev, key, updater));
  };

  const updateActiveProgress = (updater: (prev: ExplorerProgress) => ExplorerProgress) => {
    updateProgressForKey(progressKey, updater);
  };

  // Distinct entry flows for the 5 user categories — clicking never auto-grants restricted roles
  const handleSelectCategory = (category: RoleCategory) => {
    setBannerNotice(null);

    if (category === 'traveller') {
      if (currentUser) {
        setActiveRole('traveller');
        navigateScreen('dashboard');
      } else {
        navigateScreen('explore');
      }
      return;
    }

    if (category === 'admin') {
      if (isAuthorizedAdmin(currentUser)) {
        setActiveRole('admin');
        navigateScreen('dashboard', 'admin');
      } else {
        setAdminLoginOpen(true);
      }
      return;
    }

    if (!currentUser) {
      setAuthModal({ open: true, mode: 'signup', targetRole: category });
      return;
    }

    if (canAccessDashboardRole(currentUser, category)) {
      setActiveRole(category);
      navigateScreen('dashboard');
      return;
    }

    if (category === 'student') {
      setRoleHubOpen(true);
      showNotice(
        'info',
        'Activate Basic Student from Role Hub, or verify your school/college details to unlock Student access.',
      );
      return;
    }

    if (category === 'contributor') {
      if (isSimulatedDemoAccount(currentUser)) {
        showNotice(
          'error',
          'Simulated demo accounts cannot access Contributor submissions. Sign in with a real email-verified account.',
        );
        return;
      }
      showNotice(
        'info',
        'Verify your email address to unlock Tier-1 Registered Contributor submissions.',
      );
      setAuthModal({ open: true, mode: 'signup', targetRole: 'contributor' });
      return;
    }

    if (category === 'reviewer') {
      setRoleHubOpen(true);
      showNotice(
        'info',
        'Complete simulated email & phone checks to activate Basic Reviewer, or stronger checks for Verified Reviewer.',
      );
    }
  };

  const handlePublicAuthSuccess = (
    account: UserAccount,
    isNewRegistration: boolean,
    targetRole: RoleCategory | null,
  ) => {
    // Defense in depth: public OTP registration/login never auto-grants restricted roles
    const safeAccount: UserAccount = isNewRegistration
      ? {
          ...account,
          roles: {
            student: 'none',
            traveller: 'general',
            contributor: false,
            reviewer: 'none',
            admin: 'none',
          },
          govtJurisdiction: undefined,
        }
      : account;

    if (isNewRegistration) {
      pendingSignupRef.current = {
        userId: safeAccount.id,
        hints: {
          name: safeAccount.name,
          age: safeAccount.age,
          phone: safeAccount.phone,
        },
      };
    } else {
      pendingSignupRef.current = null;
    }

    if (isSimulatedDemoAccount(safeAccount) && isDemoOtpAllowed()) {
      saveDemoOtpSession(safeAccount);
    } else {
      clearDemoOtpSession();
    }
    setAuthHydrationError(null);
    setAuthHydrating(false);
    setSupabaseAdminAccount(safeAccount);
    setProgressByUser((prev) =>
      prev[safeAccount.id]
        ? prev
        : { ...prev, [safeAccount.id]: normalizeLoadedProgress(DEFAULT_PROGRESS) },
    );
    setSavedOnly(false);
    setSessionUserId(safeAccount.id);
    setBannerNotice(null);

    if (targetRole && canAccessDashboardRole(safeAccount, targetRole)) {
      navigateScreen('dashboard', targetRole);
      return;
    }

    if (targetRole === 'student') {
      navigateScreen('learn');
      showNotice(
        'success',
        `Welcome, ${safeAccount.name}. Your email is verified with the default Traveller role; explore the Student Learning Portal or activate Student perks in Role Hub.`,
      );
      return;
    }

    const defaultRole = getDefaultRoleForAccount(safeAccount);
    navigateScreen('dashboard', defaultRole);

    if (targetRole && !canAccessDashboardRole(safeAccount, targetRole)) {
      setRoleHubOpen(true);
      showNotice(
        'info',
        `Signed in with the default Traveller role. Complete ${targetRole} verification to unlock that workspace.`,
      );
    } else if (isNewRegistration) {
      showNotice(
        'success',
        `Email verified. Welcome to Bharat Yathra, ${safeAccount.name} (Traveller).`,
      );
    }
  };

  const handleApplyVerification = (
    updater: (user: UserAccount) => UserAccount,
    nextRole?: 'student' | 'traveller' | 'contributor' | 'reviewer',
  ) => {
    if (!currentUser || currentUser.isDemo) {
      showNotice('error', 'Sign in with a personal account to update profile verifications.');
      return;
    }
    if (currentUser.authProvider === 'supabase') {
      showNotice(
        'info',
        'Role upgrades (Contributor, Reviewer, Admin) require backend verification and approval in Supabase.',
      );
      return;
    }
    updateCurrentUser(updater);
    if (nextRole) {
      setActiveRole(nextRole);
      navigateScreen('dashboard');
    }
    showNotice(
      'success',
      'Simulated verification updated in local browser storage. Real identity checks require backend API integration.',
    );
  };

  const handleRequestGovtAdmin = (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => {
    const canonicalState = normalizeIndianState(details.jurisdiction);
    if (!canonicalState) {
      showNotice('error', 'Select a valid Indian State or Union Territory for jurisdiction.');
      return;
    }

    const boundUserId = currentUser && !currentUser.isDemo ? currentUser.id : null;
    const req: GovtAdminRequest = {
      id: createEntityId('gov-req'),
      userId: boundUserId,
      applicantName: details.name.trim(),
      officialEmail: details.officialEmail.trim().toLowerCase(),
      department: details.department.trim(),
      designation: details.designation.trim(),
      jurisdiction: canonicalState,
      status: 'Pending Approval',
      requestedAt: nowIso(),
    };
    setGovtRequests((prev) => [req, ...prev]);

    if (boundUserId && currentUser?.roles.admin === 'none') {
      updateCurrentUser((u) => ({
        ...u,
        roles: { ...u.roles, admin: 'govt_pending' },
      }));
    }

    showNotice(
      'info',
      boundUserId
        ? 'Government Admin request bound to your account ID and queued for Super Admin approval.'
        : 'Request queued as unlinked. Register an account with this email so it binds to your account ID, then await Super Admin approval.',
    );
  };

  const handleAdminLoginSuccess = (
    account: UserAccount,
    targetRole: Extract<RoleCategory, 'admin' | 'reviewer'>,
  ) => {
    clearDemoOtpSession();
    setSavedOnly(false);
    setSupabaseAdminAccount(account);
    setSessionUserId(account.id);
    setBannerNotice(null);
    navigateScreen('dashboard', targetRole);
    const roleLabel =
      account.roles.admin === 'super_admin'
        ? 'Super Admin'
        : account.roles.admin === 'govt_admin'
          ? `Government Administrator (${account.govtJurisdiction ?? 'State'})`
          : 'Moderator / Reviewer';
    showNotice('success', `Signed in as ${account.name} (${roleLabel}).`);
  };

  const logoutPendingRef = useRef(false);

  const handleLogout = async () => {
    if (logoutPendingRef.current) return;
    logoutPendingRef.current = true;
    try {
      if (currentUser?.authProvider === 'supabase') {
        const res = await signOutAdminFromSupabase();
        if (!res.ok) {
          showNotice('error', res.error ?? 'Could not sign out from Supabase. Please try again.');
          return;
        }
      }
      clearDemoOtpSession();
      pendingSignupRef.current = null;
      setAuthHydrationError(null);
      setAuthHydrating(false);
      setSupabaseAdminAccount(null);
      setSessionUserId(null);
      setActiveRole('traveller');
      setSavedOnly(false);
      setBannerNotice(null);
      navigateScreen('home');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not complete sign out. Please try again.';
      showNotice('error', msg);
    } finally {
      logoutPendingRef.current = false;
    }
  };

  // Reset Demo Data (confirmed via accessible dialog, never window.confirm)
  const handleResetDemoData = () => {
    [
      STORAGE_DESTS,
      STORAGE_ALERTS,
      STORAGE_PROGRESS_BY_USER,
      STORAGE_ACCOUNTS,
      STORAGE_SESSION,
      STORAGE_SUBS,
      STORAGE_REVIEWS,
      STORAGE_GOVT,
      STORAGE_UI_STATE,
    ].forEach(safeRemoveKey);

    setDestinations(INITIAL_DESTINATIONS);
    setAlerts(INITIAL_SAFETY_ALERTS);
    setProgressByUser({});
    setAccounts([]);
    setSessionUserId(null);
    setSubmissions(INITIAL_SUBMISSIONS);
    setReviews(INITIAL_REVIEWS);
    setGovtRequests(INITIAL_GOVT_REQUESTS);
    setStorageWarnings([]);
    handleResetFilters();
    setMapSelectedId(INITIAL_DESTINATIONS[0]?.id ?? null);
    setDrawerDestId(null);
    setResetConfirmOpen(false);
    setActiveRole('traveller');
    navigateScreen('home');
    showNotice('info', 'All local prototype data has been reset to the clean sample catalog.');
  };

  // Anti-XP-farming bookmark toggle (XP awarded only once per destination ID per account)
  const handleToggleBookmark = (id: string) => {
    updateActiveProgress((prev) => {
      const exists = prev.bookmarks.includes(id);
      const alreadyRewarded = prev.rewardedBookmarkIds.includes(id);
      if (exists) {
        return {
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => b !== id),
        };
      }
      return {
        ...prev,
        bookmarks: [...prev.bookmarks, id],
        rewardedBookmarkIds: alreadyRewarded
          ? prev.rewardedBookmarkIds
          : [...prev.rewardedBookmarkIds, id],
        xp: alreadyRewarded ? prev.xp : prev.xp + 5,
      };
    });
  };

  // One-time endorsement per destination per account
  const handleVerifyDestination = (id: string) => {
    if (progress.verifiedIds.includes(id)) return;
    setDestinations((prev) =>
      prev.map((d) => (d.id === id ? { ...d, verifications: d.verifications + 1 } : d)),
    );
    updateActiveProgress((prev) => ({
      ...prev,
      verifiedIds: [...prev.verifiedIds, id],
      xp: prev.xp + 15,
    }));
  };

  // Field notes: account-bound ownership, no free-text impersonation, XP capped once per destination
  const handleAddFieldNote = (id: string, text: string): boolean => {
    const cleanText = text.trim();
    const check = isMeaningfulText(cleanText, 10, 'Field note');
    if (!check.valid) {
      showNotice(
        'error',
        check.error ?? 'Field note must contain meaningful text (at least 10 characters and 3 distinct words).',
      );
      return false;
    }

    const targetDest = destinations.find((d) => d.id === id);
    if (!targetDest) {
      showNotice('error', 'Destination not found.');
      return false;
    }

    const newNote: FieldNote = currentUser
      ? {
          id: createEntityId('fn'),
          authorId: currentUser.id,
          authorKind: 'account',
          author: currentUser.name,
          date: nowIso(),
          text: cleanText,
          helpful: 0,
        }
      : {
          id: createEntityId('fn'),
          authorId: null,
          authorKind: 'guest',
          author: 'Guest Contribution',
          date: nowIso(),
          text: cleanText,
          helpful: 0,
        };

    const nextDestinations = destinations.map((d) =>
      d.id === id ? { ...d, fieldNotes: [newNote, ...d.fieldNotes] } : d,
    );
    const nextProgress = buildNextProgressMap(progressByUser, progressKey, (prev) => {
      const alreadyRewarded = prev.rewardedNoteDestIds.includes(id);
      return {
        ...prev,
        rewardedNoteDestIds: alreadyRewarded
          ? prev.rewardedNoteDestIds
          : [...prev.rewardedNoteDestIds, id],
        xp: alreadyRewarded ? prev.xp : prev.xp + 15,
      };
    });

    const saved = persistMultipleJson([
      { key: STORAGE_DESTS, value: nextDestinations },
      { key: STORAGE_PROGRESS_BY_USER, value: nextProgress },
    ]);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Could not save field note to browser storage.');
      return false;
    }

    setDestinations(nextDestinations);
    setProgressByUser(nextProgress);
    showNotice('success', 'Field note saved locally.');
    return true;
  };

  const handleEditFieldNote = (destId: string, noteId: string, text: string): boolean => {
    const dest = destinations.find((d) => d.id === destId);
    const existingNote = dest?.fieldNotes.find((n) => n.id === noteId);
    if (!dest || !existingNote) {
      showNotice('error', 'Field note not found.');
      return false;
    }
    if (!canManageFieldNote(currentUser, existingNote)) {
      showNotice('error', 'Access denied: you can only edit field notes owned by your signed-in account.');
      return false;
    }
    const cleanText = text.trim();
    const check = isMeaningfulText(cleanText, 10, 'Field note');
    if (!check.valid) {
      showNotice('error', check.error ?? 'Field note must contain meaningful text.');
      return false;
    }
    const nextDestinations = destinations.map((d) =>
      d.id === destId
        ? {
            ...d,
            fieldNotes: d.fieldNotes.map((n) =>
              n.id === noteId ? { ...n, text: cleanText, editedAt: nowIso() } : n,
            ),
          }
        : d,
    );
    const saved = safeSaveJson(STORAGE_DESTS, nextDestinations);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Failed to save edited field note.');
      return false;
    }
    setDestinations(nextDestinations);
    showNotice('success', 'Your field note has been updated.');
    return true;
  };

  const handleDeleteFieldNote = (destId: string, noteId: string) => {
    const dest = destinations.find((d) => d.id === destId);
    const existingNote = dest?.fieldNotes.find((n) => n.id === noteId);
    if (!dest || !existingNote) {
      showNotice('error', 'Field note not found.');
      return;
    }
    if (!canManageFieldNote(currentUser, existingNote)) {
      showNotice('error', 'Access denied: you can only delete field notes owned by your signed-in account.');
      return;
    }
    const nextDestinations = destinations.map((d) =>
      d.id === destId ? { ...d, fieldNotes: d.fieldNotes.filter((n) => n.id !== noteId) } : d,
    );
    const saved = safeSaveJson(STORAGE_DESTS, nextDestinations);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Failed to delete field note from browser storage.');
      return;
    }
    setDestinations(nextDestinations);
    showNotice('info', 'Your field note has been deleted.');
  };

  // Strictly enforce verified contributor auth inside the actual submission handler
  const handleSubmitDestination = (submission: DestinationSubmission) => {
    if (!canSubmitDestination(currentUser) || !currentUser) {
      showNotice(
        'error',
        'Access denied: only authenticated users with completed Contributor verification can submit destinations.',
      );
      return;
    }

    if (currentUser.authProvider === 'supabase' && contributionSubmitPendingRef.current) {
      showNotice('info', 'A submission is already in progress. Please wait for it to finish.');
      return;
    }

    const canonicalState = normalizeIndianState(submission.state);
    if (!canonicalState) {
      showNotice('error', 'Select a valid Indian State or Union Territory.');
      return;
    }

    const coordCheck = validateIndianCoordinates(submission.lat, submission.lon);
    if (!coordCheck.valid || coordCheck.lat === undefined || coordCheck.lon === undefined) {
      showNotice('error', coordCheck.error ?? 'Provide valid Indian GPS coordinates.');
      return;
    }

    if (hasDuplicateDestination(submission.name, canonicalState, destinations, submissions)) {
      showNotice('error', 'A destination with this name and state already exists or is pending review.');
      return;
    }

    if (!isMeaningfulText(submission.description, 20, 'Description').valid) {
      showNotice('error', 'Description must contain meaningful details (at least 20 characters).');
      return;
    }

    const timestampIso = nowIso();
    const enriched: DestinationSubmission = {
      ...submission,
      id: submission.id || createEntityId('sub'),
      state: canonicalState,
      lat: coordCheck.lat,
      lon: coordCheck.lon,
      submittedById: currentUser.id,
      submittedByName: currentUser.name,
      submittedAt: timestampIso,
      status: 'Pending Review',
      mediaAuthenticated: false,
      publishedDestinationId: undefined,
      history: [
        {
          id: createEntityId('hist'),
          status: 'Pending Review',
          note: 'Submitted for Moderation Review',
          actor: currentUser.name,
          timestamp: timestampIso,
        },
      ],
    };

    const nextSubmissions = [enriched, ...submissions];
    const nextProgress = buildNextProgressMap(progressByUser, currentUser.id, (prev) => ({
      ...prev,
      contributionsCount: prev.contributionsCount + 1,
    }));
    const saved = persistMultipleJson([
      { key: STORAGE_SUBS, value: nextSubmissions },
      { key: STORAGE_PROGRESS_BY_USER, value: nextProgress },
    ]);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Submission could not be saved to browser storage.');
      return;
    }

    setSubmissions(nextSubmissions);
    setProgressByUser(nextProgress);
    if (currentUser.authProvider === 'supabase') {
      queueDatabaseContribution(
        {
          authorRole: 'contributor',
          contributionType: 'destination_submission',
          title: enriched.name,
          state: canonicalState,
          destinationId: null,
          evidenceNotes: enriched.references || 'Submitted via Contributor workspace',
          payload: {
            district: enriched.district,
            region: enriched.region,
            category: enriched.category,
            description: enriched.description,
            history: enriched.historicalContext || enriched.description,
            nearest_transit: enriched.nearestTransit || null,
            lat: enriched.lat,
            lon: enriched.lon,
          },
        },
        {
          pending: `Saving "${enriched.name}" to the database moderation queue…`,
          success: `"${enriched.name}" saved to the database moderation queue (Pending Review).`,
          failurePrefix: 'Saved locally in browser only — database submission failed',
        },
      );
    } else {
      showNotice(
        'success',
        `"${enriched.name}" saved locally to the prototype moderation queue. Content approval never marks the site safe.`,
      );
    }
  };

  const handleSubmitPhotoContribution = (params: {
    destinationId: string;
    destinationName: string;
    state: string;
    photoLabel: string;
    photoCount: number;
  }) => {
    if (!canSubmitDestination(currentUser) || !currentUser) {
      showNotice(
        'error',
        'Access denied: email-verified Tier-1 Registered Contributor account required.',
      );
      return;
    }
    if (currentUser.authProvider !== 'supabase') {
      showNotice(
        'error',
        'Simulated demo accounts cannot earn Yathra Credits. Sign in with a real Supabase account.',
      );
      return;
    }
    if (contributionSubmitPendingRef.current) {
      showNotice('info', 'A submission is already in progress. Please wait for it to finish.');
      return;
    }

    const numericDestId = params.destinationId.startsWith('db-')
      ? Number.parseInt(params.destinationId.slice(3), 10)
      : null;

    queueDatabaseContribution(
      {
        authorRole: 'contributor',
        contributionType: 'destination_photo',
        title: `Photo: ${params.destinationName}`,
        state: params.state,
        destinationId: Number.isFinite(numericDestId) ? numericDestId : null,
        evidenceNotes: params.photoLabel,
        payload: { photoCount: params.photoCount, destinationName: params.destinationName },
      },
      {
        pending: `Saving photo submission for "${params.destinationName}" to moderation queue…`,
        success: `Photo submission for "${params.destinationName}" saved (Pending Review — +10 credits upon approval).`,
        failurePrefix: 'Photo submission failed',
      },
    );
  };

  // Enforce ownership + contributor verification + status guard inside update handler
  const handleUpdateSubmission = (updated: DestinationSubmission) => {
    if (!canSubmitDestination(currentUser) || !currentUser) {
      showNotice('error', 'Access denied: verified Contributor account required to revise submissions.');
      return;
    }

    const existing = submissions.find((s) => s.id === updated.id);
    if (!existing) {
      showNotice('error', 'Submission not found.');
      return;
    }

    if (!canEditSubmission(currentUser, existing)) {
      showNotice(
        'error',
        existing.submittedById !== currentUser.id
          ? 'Access denied: you can only edit or resubmit your own destination submissions.'
          : 'Only submissions marked "Changes Requested" can be revised and resubmitted.',
      );
      return;
    }

    const canonicalState = normalizeIndianState(updated.state);
    if (!canonicalState) {
      showNotice('error', 'Select a valid Indian State or Union Territory.');
      return;
    }

    const coordCheck = validateIndianCoordinates(updated.lat, updated.lon);
    if (!coordCheck.valid || coordCheck.lat === undefined || coordCheck.lon === undefined) {
      showNotice('error', coordCheck.error ?? 'Provide valid Indian GPS coordinates.');
      return;
    }

    if (
      hasDuplicateDestination(updated.name, canonicalState, destinations, submissions, existing.id)
    ) {
      showNotice('error', 'Another listing with this name and state already exists.');
      return;
    }

    const timestampIso = nowIso();
    const safeUpdated: DestinationSubmission = {
      ...updated,
      state: canonicalState,
      lat: coordCheck.lat,
      lon: coordCheck.lon,
      submittedById: existing.submittedById,
      submittedByName: existing.submittedByName,
      submittedAt: timestampIso,
      publishedDestinationId: existing.publishedDestinationId,
      status: 'Pending Review',
      mediaAuthenticated: false,
      history: [
        ...(existing.history ?? []),
        {
          id: createEntityId('hist'),
          status: 'Pending Review',
          note: 'Revised and resubmitted by contributor',
          actor: currentUser.name,
          timestamp: timestampIso,
        },
      ],
    };

    const nextSubmissions = submissions.map((s) => (s.id === existing.id ? safeUpdated : s));
    const saved = safeSaveJson(STORAGE_SUBS, nextSubmissions);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Revised submission could not be saved.');
      return;
    }
    setSubmissions(nextSubmissions);
    showNotice('success', `Revised submission "${safeUpdated.name}" returned to Pending Review.`);
  };

  const handleModerateSubmission = (id: string, status: SubmissionStatus, note: string) => {
    if (!isAuthorizedAdmin(currentUser) || !currentUser) {
      showNotice('error', 'Only authorized administrators can moderate destination submissions.');
      return;
    }

    const target = submissions.find((s) => s.id === id);
    if (!target) {
      showNotice('error', 'Moderation failed: target submission no longer exists.');
      return;
    }

    if (!canModerateDestination(currentUser, target.state)) {
      showNotice(
        'error',
        `Your Government Admin jurisdiction (${currentUser.govtJurisdiction ?? 'none'}) cannot moderate destinations in ${target.state}.`,
      );
      return;
    }

    const transitionCheck = canTransitionSubmissionStatus(target.status, status);
    if (!transitionCheck.allowed) {
      showNotice('error', transitionCheck.error ?? 'Invalid moderation transition.');
      return;
    }

    if (!canModerateOwnSubmission(currentUser, target.submittedById)) {
      showNotice('error', 'Self-approval blocked: you cannot moderate your own destination submission.');
      return;
    }

    const cleanNote = note.trim();
    if ((status === 'Rejected' || status === 'Changes Requested') && cleanNote.length < 8) {
      showNotice('error', 'Provide a clear moderator reason (at least 8 characters).');
      return;
    }

    let publishedId = target.publishedDestinationId;
    let nextDestinations = destinations;
    let nextProgress = progressByUser;
    let unpublishRemovedId: string | null = null;

    // Immediately unpublish if a previously approved destination is rejected or sent back for changes
    if ((status === 'Rejected' || status === 'Changes Requested') && publishedId) {
      unpublishRemovedId = publishedId;
      nextDestinations = destinations.filter((d) => d.id !== unpublishRemovedId);
      publishedId = undefined;
    }

    // Content approval publishes heritage info ONLY — safety remains explicitly unverified
    if (status === 'Approved') {
      if (!publishedId) {
        publishedId = `pub-${target.id}`;
        const publishedDest: Destination = {
          id: publishedId,
          name: target.name,
          state: target.state,
          district: target.district,
          region: target.region,
          category: target.category,
          era: target.era,
          coordinates: { lat: target.lat, lon: target.lon },
          elevation: 'Not yet verified',
          bestSeason: target.bestSeason,
          nearestTransit: target.nearestTransit || 'Information unavailable',
          summary: target.description,
          narrative: target.historicalContext || target.description,
          highlights: [
            `Reference cited by contributor: ${target.references}`,
            `Photo metadata entries: ${target.photoCount} (not independently authenticated)`,
          ],
          etiquette: [
            'Respect local residents, heritage structures, and natural ecosystems.',
            'Verify local conditions with district authorities before travel.',
          ],
          svgMotif:
            target.category === 'Natural Wonders'
              ? 'forest'
              : target.category === 'Sacred & Coastal'
                ? 'river'
                : 'caves',
          imageCaption: `Community Submission — ${target.name}, ${target.district}, ${target.state} (content approved; safety not yet verified).`,
          verifications: 0,
          contributor: target.submittedByName,
          isCommunityAdded: true,
          isSampleData: false,
          safety: {
            safetyVerified: false,
            overall: null,
            tier: 'Unverified',
            daylight: null,
            soloComfort: null,
            connectivity: null,
            medicalAccess: null,
            terrain: 'Unverified',
            advisories: target.safetyNotes
              ? [`Contributor note (unverified): ${target.safetyNotes}`]
              : ['Official safety assessment has not yet been completed for this destination.'],
            nearestHospital: 'Information unavailable — not yet verified',
            emergencyContact: '112 (National Emergency) · 1363 (Tourist Helpline)',
          },
          fieldNotes: target.safetyNotes
            ? [
                {
                  id: createEntityId('fn'),
                  authorId: target.submittedById,
                  authorKind: 'account',
                  author: target.submittedByName,
                  date: nowIso(),
                  text: target.safetyNotes,
                  helpful: 0,
                },
              ]
            : [],
        };
        nextDestinations = deduplicateById([publishedDest, ...destinations]);
      }

      // Award +60 XP ONCE to the contributor's isolated account bucket
      nextProgress = buildNextProgressMap(progressByUser, target.submittedById, (prev) => {
        if (prev.rewardedSubmissionIds.includes(target.id)) return prev;
        return {
          ...prev,
          rewardedSubmissionIds: [...prev.rewardedSubmissionIds, target.id],
          xp: prev.xp + 60,
        };
      });
    }

    const entry = {
      id: createEntityId('hist'),
      status,
      note: cleanNote || `Status updated to ${status}`,
      actor: currentUser.name,
      timestamp: nowIso(),
    };

    const nextSubmissions = submissions.map((s) =>
      s.id === id
        ? {
            ...s,
            status,
            moderatorNote: cleanNote || s.moderatorNote,
            moderatedBy: currentUser.name,
            publishedDestinationId: publishedId,
            history: [...(s.history ?? []), entry],
          }
        : s,
    );

    const writes: Array<{ key: string; value: unknown }> = [
      { key: STORAGE_SUBS, value: nextSubmissions },
    ];
    if (nextDestinations !== destinations) writes.push({ key: STORAGE_DESTS, value: nextDestinations });
    if (nextProgress !== progressByUser) writes.push({ key: STORAGE_PROGRESS_BY_USER, value: nextProgress });

    const saved = persistMultipleJson(writes);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Moderation update could not be saved.');
      return;
    }

    if (nextDestinations !== destinations) setDestinations(nextDestinations);
    if (nextProgress !== progressByUser) setProgressByUser(nextProgress);
    if (unpublishRemovedId) {
      setDrawerDestId((prev) => (prev === unpublishRemovedId ? null : prev));
      setMapSelectedId((prev) => (prev === unpublishRemovedId ? null : prev));
    }
    setSubmissions(nextSubmissions);
    showNotice('success', `Submission "${target.name}" marked as ${status}.`);
  };

  const handleSubmitReview = (review: ReviewSubmission) => {
    if (!currentUser || currentUser.roles.reviewer === 'none') {
      showNotice('error', 'Access denied: activate a Reviewer role before submitting reviews.');
      return;
    }

    if (isSimulatedDemoAccount(currentUser)) {
      showNotice(
        'error',
        'Simulated demo accounts cannot submit reviews. Sign in with verified Supabase Email OTP.',
      );
      return;
    }

    if (currentUser.authProvider === 'supabase' && contributionSubmitPendingRef.current) {
      showNotice('info', 'A submission is already in progress. Please wait for it to finish.');
      return;
    }

    const duplicate = reviews.some(
      (r) => r.authorId === currentUser.id && r.destinationId === review.destinationId,
    );
    if (duplicate) {
      showNotice('error', 'You already have a review for this destination. Edit or delete it instead.');
      return;
    }

    if (review.visitDate && review.visitDate > getTodayIso()) {
      showNotice('error', 'Visit date cannot be in the future.');
      return;
    }

    if (!isMeaningfulText(review.comment, 15, 'Review comment').valid) {
      showNotice('error', 'Review comment must contain meaningful details (at least 15 characters).');
      return;
    }

    const hasEvidenceText = Boolean(review.evidenceSummary && review.evidenceSummary.trim().length > 0);
    if (review.tier === 'verified' || hasEvidenceText) {
      const evCheck = isMeaningfulEvidence(review.evidenceSummary ?? '');
      if (!evCheck.valid) {
        showNotice('error', evCheck.error ?? 'Provide meaningful visit evidence.');
        return;
      }
    }

    const safeReview: ReviewSubmission = {
      ...review,
      authorId: currentUser.id,
      authorName: currentUser.name,
      tier: currentUser.roles.reviewer === 'verified' ? 'verified' : 'basic',
      status: 'Pending Review',
      evidenceStatus: hasEvidenceText ? 'submitted' : 'none',
      evidenceAuthenticated: false,
      history: [],
    };

    const nextReviews = [safeReview, ...reviews];
    const nextProgress = buildNextProgressMap(progressByUser, currentUser.id, (prev) => {
      const alreadyRewarded = prev.rewardedReviewDestIds.includes(review.destinationId);
      return {
        ...prev,
        rewardedReviewDestIds: alreadyRewarded
          ? prev.rewardedReviewDestIds
          : [...prev.rewardedReviewDestIds, review.destinationId],
        xp: alreadyRewarded ? prev.xp : prev.xp + 20,
      };
    });

    const saved = persistMultipleJson([
      { key: STORAGE_REVIEWS, value: nextReviews },
      { key: STORAGE_PROGRESS_BY_USER, value: nextProgress },
    ]);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Review could not be saved to browser storage.');
      return;
    }

    setReviews(nextReviews);
    setProgressByUser(nextProgress);
    if (currentUser.authProvider === 'supabase') {
      const destState = destinations.find((d) => d.id === safeReview.destinationId)?.state ?? null;
      const numericDestId = safeReview.destinationId.startsWith('db-')
        ? Number.parseInt(safeReview.destinationId.slice(3), 10)
        : null;
      queueDatabaseContribution(
        {
          authorRole: 'traveller',
          contributionType: 'travel_review',
          title: `Review: ${safeReview.destinationName}`,
          state: destState,
          destinationId: Number.isFinite(numericDestId) ? numericDestId : null,
          evidenceNotes: safeReview.evidenceSummary || safeReview.comment,
          payload: { rating: safeReview.rating, visitDate: safeReview.visitDate },
        },
        {
          pending: 'Saving review to the database moderation queue…',
          success: `Your review for ${safeReview.destinationName} was saved to the database moderation queue (Pending Review).`,
          failurePrefix: 'Review saved locally in browser only — database submission failed',
        },
      );
    } else {
      showNotice(
        'success',
        `Review for ${safeReview.destinationName} saved locally in browser prototype (Pending Review). Evidence submitted – authenticity not independently verified.`,
      );
    }
  };

  const handleUpdateReview = (updated: ReviewSubmission) => {
    if (!currentUser) {
      showNotice('error', 'Sign in to edit your review.');
      return;
    }
    const existing = reviews.find((r) => r.id === updated.id);
    if (!existing) return;

    if (existing.authorId !== currentUser.id) {
      showNotice('error', 'Access denied: you can only edit your own reviews.');
      return;
    }

    if (updated.visitDate && updated.visitDate > getTodayIso()) {
      showNotice('error', 'Visit date cannot be in the future.');
      return;
    }

    if (!isMeaningfulText(updated.comment, 15, 'Review comment').valid) {
      showNotice('error', 'Review comment must contain meaningful details.');
      return;
    }

    const hasEvidenceText = Boolean(updated.evidenceSummary && updated.evidenceSummary.trim().length > 0);
    if (existing.tier === 'verified' || hasEvidenceText) {
      const evCheck = isMeaningfulEvidence(updated.evidenceSummary ?? '');
      if (!evCheck.valid) {
        showNotice('error', evCheck.error ?? 'Provide meaningful visit evidence.');
        return;
      }
    }

    const nextReviews = reviews.map((r) =>
      r.id === existing.id
        ? {
            ...updated,
            authorId: existing.authorId,
            authorName: existing.authorName,
            tier: existing.tier,
            status: 'Pending Review' as const,
            evidenceStatus: hasEvidenceText ? ('submitted' as const) : ('none' as const),
            evidenceAuthenticated: false as const,
            history: existing.history ?? [],
            updatedAt: nowIso(),
          }
        : r,
    );

    const saved = safeSaveJson(STORAGE_REVIEWS, nextReviews);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Updated review could not be saved.');
      return;
    }

    setReviews(nextReviews);
    showNotice('success', 'Review updated and returned to Pending Review.');
  };

  const handleDeleteReview = (reviewId: string) => {
    if (!currentUser) return;
    const existing = reviews.find((r) => r.id === reviewId);
    if (!existing) return;
    if (existing.authorId !== currentUser.id) {
      showNotice('error', 'Access denied: you can only delete your own reviews.');
      return;
    }
    const nextReviews = reviews.filter((r) => r.id !== reviewId);
    const saved = safeSaveJson(STORAGE_REVIEWS, nextReviews);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Review could not be deleted from browser storage.');
      return;
    }
    setReviews(nextReviews);
    showNotice('info', 'Your review has been deleted.');
  };

  const handleModerateReview = (id: string, status: SubmissionStatus, note?: string) => {
    if (!isAuthorizedAdmin(currentUser) || !currentUser) {
      showNotice('error', 'Only authorized administrators can moderate reviews.');
      return;
    }
    const target = reviews.find((r) => r.id === id);
    if (!target) {
      showNotice('error', 'Review not found.');
      return;
    }

    const targetDest = destinations.find((d) => d.id === target.destinationId);
    if (!isSuperAdmin(currentUser)) {
      if (!targetDest || !canModerateReview(currentUser, targetDest.state)) {
        showNotice(
          'error',
          targetDest
            ? `Your Government Admin jurisdiction (${currentUser.govtJurisdiction ?? 'none'}) cannot moderate reviews for ${targetDest.name} (${targetDest.state}).`
            : 'Cannot verify destination jurisdiction for this review. Moderation blocked for Government Admin.',
        );
        return;
      }
    }

    const transitionCheck = canTransitionReviewStatus(target.status, status);
    if (!transitionCheck.allowed) {
      showNotice('error', transitionCheck.error ?? 'Invalid review moderation transition.');
      return;
    }

    if (!canModerateOwnSubmission(currentUser, target.authorId)) {
      showNotice('error', 'Self-approval blocked: you cannot moderate your own review.');
      return;
    }

    const cleanNote = note?.trim() ?? '';
    if (status === 'Rejected' && cleanNote.length < 8) {
      showNotice('error', 'Provide a clear reason (at least 8 characters) when rejecting a review.');
      return;
    }

    const hasEvidence = Boolean(target.evidenceSummary && target.evidenceSummary.trim().length > 0);
    const historyEntry: ReviewModerationHistoryEntry = {
      id: createEntityId('rhist'),
      moderatorId: currentUser.id,
      moderatorName: currentUser.name,
      moderatorRole: currentUser.roles.admin === 'super_admin' ? 'super_admin' : 'govt_admin',
      previousStatus: target.status,
      newStatus: status,
      note: cleanNote || `Status updated to ${status}`,
      timestamp: nowIso(),
      destinationId: target.destinationId,
    };

    const nextReviews = reviews.map((r) =>
      r.id === id
        ? {
            ...r,
            status,
            evidenceStatus: hasEvidence ? ('moderator_reviewed' as const) : ('none' as const),
            evidenceAuthenticated: false as const,
            moderatorNote: cleanNote || r.moderatorNote,
            history: [...(r.history ?? []), historyEntry],
          }
        : r,
    );

    const saved = safeSaveJson(STORAGE_REVIEWS, nextReviews);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Review moderation update could not be saved.');
      return;
    }
    setReviews(nextReviews);
    showNotice('success', `Review marked as ${status}.`);
  };

  // Guests cannot submit alerts; all submitted alerts enter Pending Review with 0 XP
  const handleAddAlert = (alert: SafetyAlert) => {
    if (!canSubmitAlert(currentUser) || !currentUser) {
      showNotice('error', 'Sign in required: guests cannot submit public safety advisories.');
      return;
    }

    if (currentUser.authProvider === 'supabase' && contributionSubmitPendingRef.current) {
      showNotice('info', 'A submission is already in progress. Please wait for it to finish.');
      return;
    }

    const targetDest = destinations.find((d) => d.id === alert.destinationId);
    if (!targetDest) {
      showNotice('error', 'Select a valid destination for this advisory.');
      return;
    }

    if (hasAuthorityImpersonation(`${alert.title} ${alert.detail}`)) {
      showNotice(
        'error',
        'Advisories cannot impersonate official police, district, government, or emergency authorities.',
      );
      return;
    }

    if (
      !isMeaningfulText(alert.title, 8, 'Headline').valid ||
      !isMeaningfulText(alert.detail, 15, 'Advisory details').valid
    ) {
      showNotice('error', 'Provide a clear, meaningful advisory headline and description.');
      return;
    }

    const expiryCheck = validateAlertExpiry(alert.expiresAt);
    if (!expiryCheck.valid || !expiryCheck.expiresAt) {
      showNotice('error', expiryCheck.error ?? 'Select a valid future expiry date (up to 180 days).');
      return;
    }

    const isDemoOfficial = isAuthorizedAdmin(currentUser);
    const safeAlert: SafetyAlert = {
      ...alert,
      id: alert.id || createEntityId('al'),
      destinationName: targetDest.name,
      state: targetDest.state,
      reportedBy: isDemoOfficial
        ? `${currentUser.name} (Demo Moderator)`
        : `${currentUser.name} (Community Member)`,
      submittedById: currentUser.id,
      sourceType: isDemoOfficial ? 'official_demo' : 'community',
      status: 'Pending Review',
      reportedAt: nowIso(),
      expiresAt: expiryCheck.expiresAt,
      moderationHistory: [],
    };

    const nextAlerts = [safeAlert, ...alerts];
    const saved = safeSaveJson(STORAGE_ALERTS, nextAlerts);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Safety advisory could not be saved.');
      return;
    }
    setAlerts(nextAlerts);
    if (currentUser.authProvider === 'supabase') {
      const numericDestId = targetDest.id.startsWith('db-')
        ? Number.parseInt(targetDest.id.slice(3), 10)
        : null;
      queueDatabaseContribution(
        {
          authorRole: 'traveller',
          contributionType: 'safety_info',
          title: safeAlert.title,
          state: targetDest.state,
          destinationId: Number.isFinite(numericDestId) ? numericDestId : null,
          evidenceNotes: safeAlert.detail,
          payload: { severity: safeAlert.severity, expiresAt: safeAlert.expiresAt },
        },
        {
          pending: 'Saving safety advisory to the database moderation queue…',
          success: 'Safety advisory saved to the database moderation queue (Pending Review).',
          failurePrefix: 'Advisory saved locally in browser only — database submission failed',
        },
      );
    } else {
      showNotice(
        'info',
        'Advisory saved locally in browser prototype (Pending Review). It will not appear publicly until approved.',
      );
    }
  };

  const handleModerateAlert = (id: string, status: 'Approved' | 'Rejected', note?: string) => {
    if (!isAuthorizedAdmin(currentUser) || !currentUser) {
      showNotice('error', 'Only authorized administrators can moderate safety advisories.');
      return;
    }

    const target = alerts.find((a) => a.id === id);
    if (!target) {
      showNotice('error', 'Safety advisory not found.');
      return;
    }

    if (!canModerateAlert(currentUser, target.state)) {
      showNotice(
        'error',
        `Your Government Admin jurisdiction (${currentUser.govtJurisdiction ?? 'none'}) cannot moderate alerts in ${target.state}.`,
      );
      return;
    }

    const transitionCheck = canTransitionAlertStatus(target.status, status);
    if (!transitionCheck.allowed) {
      showNotice('error', transitionCheck.error ?? 'Invalid alert moderation transition.');
      return;
    }

    if (
      target.sourceType !== 'official_demo' &&
      !canModerateOwnSubmission(currentUser, target.submittedById)
    ) {
      showNotice('error', 'Self-approval blocked: you cannot approve your own community alert.');
      return;
    }

    const cleanNote = note?.trim() ?? '';
    if (status === 'Rejected' && cleanNote.length < 6) {
      showNotice('error', 'Provide a brief reason (at least 6 characters) when rejecting an alert.');
      return;
    }

    const historyEntry: AlertModerationHistoryEntry = {
      id: createEntityId('ahist'),
      moderatorId: currentUser.id,
      moderatorName: currentUser.name,
      moderatorRole: currentUser.roles.admin === 'super_admin' ? 'super_admin' : 'govt_admin',
      previousStatus: target.status,
      newStatus: status,
      note: cleanNote || `Status updated to ${status}`,
      timestamp: nowIso(),
    };

    const nextAlerts = alerts.map((a) =>
      a.id === id
        ? {
            ...a,
            status,
            moderatorNote: cleanNote || a.moderatorNote,
            moderatedBy: currentUser.name,
            moderationHistory: [...(a.moderationHistory ?? []), historyEntry],
          }
        : a,
    );

    const saved = safeSaveJson(STORAGE_ALERTS, nextAlerts);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Safety advisory moderation update could not be saved.');
      return;
    }
    setAlerts(nextAlerts);
    showNotice('success', `Safety advisory marked as ${status}.`);
  };

  const handleDeleteAlert = (id: string) => {
    if (!isAuthorizedAdmin(currentUser) || !currentUser) return;
    const target = alerts.find((a) => a.id === id);
    if (!target) return;
    if (!canModerateAlert(currentUser, target.state)) {
      showNotice(
        'error',
        `Your Government Admin jurisdiction (${currentUser.govtJurisdiction ?? 'none'}) cannot remove alerts in ${target.state}.`,
      );
      return;
    }
    const nextAlerts = alerts.filter((a) => a.id !== id);
    const saved = safeSaveJson(STORAGE_ALERTS, nextAlerts);
    if (!saved.ok) {
      showNotice('error', saved.error ?? 'Could not remove alert from browser storage.');
      return;
    }
    setAlerts(nextAlerts);
    showNotice('info', 'Safety advisory removed.');
  };

  const handleUpdateGovtRequest = (id: string, status: GovtAdminRequest['status']) => {
    if (!canManageGovtAdmins(currentUser)) {
      showNotice('error', 'Only Super Admin can approve, reject, or revoke Government Admin access.');
      return;
    }
    const targetReq = govtRequests.find((g) => g.id === id);
    if (!targetReq) return;

    // Bind strictly by stable account ID — NEVER auto-grant by email string alone
    if (status === 'Approved') {
      if (!targetReq.userId) {
        showNotice(
          'error',
          'Cannot approve an unlinked request. The applicant must register an account matching this request so it binds to a stable account ID.',
        );
        return;
      }
      const linkedAccount = accounts.find((acc) => acc.id === targetReq.userId);
      if (!linkedAccount) {
        showNotice('error', 'The linked applicant account no longer exists in local storage.');
        return;
      }
      if (!normalizeIndianState(targetReq.jurisdiction)) {
        showNotice('error', 'Cannot approve a request without a valid canonical Indian State/UT jurisdiction.');
        return;
      }
    }

    setGovtRequests((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status,
              reviewedBy: currentUser?.name ?? 'Super Admin',
              reviewedAt: nowIso(),
            }
          : g,
      ),
    );

    if (targetReq.userId) {
      const canonicalState = normalizeIndianState(targetReq.jurisdiction) ?? undefined;
      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id !== targetReq.userId) return acc;
          if (acc.roles.admin === 'super_admin') return acc;
          if (status === 'Approved') {
            return {
              ...acc,
              roles: { ...acc.roles, admin: 'govt_admin' },
              govtJurisdiction: canonicalState,
            };
          }
          return {
            ...acc,
            roles: { ...acc.roles, admin: 'none' },
            govtJurisdiction: undefined,
          };
        }),
      );
    }
  };

  // Accurate quiz tracking: first attempt outcome is locked forever (retries don't inflate accuracy)
  const handleAnswerQuestion = (questionId: string, isCorrect: boolean | null, xpValue: number) => {
    updateActiveProgress((prev) => {
      const alreadyMastered = prev.completedQuizIds.includes(questionId);
      const answeredQuizIds = prev.answeredQuizIds.includes(questionId)
        ? prev.answeredQuizIds
        : [...prev.answeredQuizIds, questionId];

      if (isCorrect === null) {
        return {
          ...prev,
          answeredQuizIds,
        };
      }

      const hasFirstAttempt =
        prev.firstAttemptCorrectIds.includes(questionId) ||
        prev.firstAttemptWrongIds.includes(questionId);

      const firstAttemptCorrectIds =
        !hasFirstAttempt && isCorrect
          ? [...prev.firstAttemptCorrectIds, questionId]
          : prev.firstAttemptCorrectIds;

      const firstAttemptWrongIds =
        !hasFirstAttempt && !isCorrect
          ? [...prev.firstAttemptWrongIds, questionId]
          : prev.firstAttemptWrongIds;

      if (isCorrect && !alreadyMastered) {
        return {
          ...prev,
          xp: prev.xp + xpValue,
          streak: prev.streak + 1,
          firstAttemptCorrectIds,
          firstAttemptWrongIds,
          completedQuizIds: [...prev.completedQuizIds, questionId],
          answeredQuizIds,
        };
      }
      return {
        ...prev,
        streak: isCorrect ? prev.streak : 0,
        firstAttemptCorrectIds,
        firstAttemptWrongIds,
        answeredQuizIds,
      };
    });
  };

  const handleReviewFlashcard = (cardId: string, xpValue = 10) => {
    updateActiveProgress((prev) => {
      if (prev.reviewedFlashcardIds.includes(cardId)) return prev;
      return {
        ...prev,
        reviewedFlashcardIds: [...prev.reviewedFlashcardIds, cardId],
        xp: prev.xp + xpValue,
      };
    });
  };

  // Award safety checklist XP at most once per destination per account
  const handleRunSafetyCheck = (destinationId: string) => {
    updateActiveProgress((prev) => {
      const alreadyRewarded = prev.rewardedSafetyCheckDestIds.includes(destinationId);
      return {
        ...prev,
        safetyChecksRun: prev.safetyChecksRun + 1,
        rewardedSafetyCheckDestIds: alreadyRewarded
          ? prev.rewardedSafetyCheckDestIds
          : [...prev.rewardedSafetyCheckDestIds, destinationId],
        xp: alreadyRewarded ? prev.xp : prev.xp + 15,
      };
    });
  };

  const handleOpenSubmitPlace = () => {
    if (!currentUser) {
      setAuthModal({ open: true, mode: 'signup', targetRole: 'contributor' });
      showNotice(
        'info',
        'Create an account and verify your email to submit a destination as a Registered Contributor.',
      );
      return;
    }
    if (!canSubmitDestination(currentUser)) {
      showNotice(
        'error',
        isSimulatedDemoAccount(currentUser)
          ? 'Simulated demo accounts cannot submit destinations. Sign in with a real email-verified account.'
          : 'Verify your email address to submit destinations as a Tier-1 Registered Contributor.',
      );
      return;
    }
    setContributeOpen(true);
  };

  const navItems: { id: Exclude<AppScreen, 'dashboard'>; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Explore' },
    { id: 'map', label: 'Map' },
    { id: 'safety', label: 'Safety' },
    { id: 'learn', label: 'Learn' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E6E0D5] bg-[#FAF8F4]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6 sm:px-8">
          <button
            type="button"
            onClick={() => navigateScreen('home')}
            className="font-serif text-xl font-medium tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Bharat Yathra
          </button>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateScreen(item.id)}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  screen === item.id
                    ? 'border-[#1E3A5F] text-[#1C1917]'
                    : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {authHydrating && !currentUser ? (
            <span className="text-xs font-medium text-[#57534E] whitespace-nowrap shrink-0">
              Checking session…
            </span>
          ) : currentUser ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigateScreen('dashboard', getDefaultRoleForAccount(currentUser))}
                className="rounded-md bg-[#1E3A5F] px-3.5 py-2 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-[#8C2D2D]/40 hover:text-[#8C2D2D] whitespace-nowrap shrink-0 sm:text-sm"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAuthModal({ open: true, mode: 'login', targetRole: null })}
                className="rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9] whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthModal({ open: true, mode: 'signup', targetRole: null })}
                className="rounded-md bg-[#1E3A5F] px-3 py-2 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>

        {/* Compact mobile navigation row */}
        <nav
          className="flex items-center justify-around border-t border-[#E6E0D5] px-4 py-1.5 md:hidden"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateScreen(item.id)}
              className={`border-b-2 px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                screen === item.id
                  ? 'border-[#1E3A5F] text-[#1C1917]'
                  : 'border-transparent text-[#57534E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Role Dashboard Switcher Bar when inside personalized dashboard */}
      {screen === 'dashboard' && currentUser && (
        <RoleDashboardHeader
          user={currentUser}
          activeRole={activeRole}
          onSwitchRole={(role) => {
            if (!canAccessDashboardRole(currentUser, role)) {
              if (role === 'admin') {
                setAuthModal({ open: true, mode: 'login', targetRole: 'admin' });
              } else {
                setRoleHubOpen(true);
              }
              return;
            }
            navigateScreen('dashboard', role);
          }}
          onOpenRoleHub={() => setRoleHubOpen(true)}
          onGoHome={() => navigateScreen('home')}
          onLogout={handleLogout}
        />
      )}

      {/* Auth hydration error banner with safe retry (never pretends incomplete account is hydrated) */}
      {authHydrationError && (
        <div
          role="alert"
          className="border-b border-[#8C2D2D]/25 bg-[#8C2D2D]/10 px-6 py-2.5 text-xs text-[#8C2D2D]"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:px-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{authHydrationError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthHydrationError(null);
                setAuthHydrating(true);
                setRetryAuthTick((t) => t + 1);
              }}
              className="shrink-0 rounded-md bg-[#8C2D2D] px-3 py-1 text-xs font-medium text-[#FAF8F4] hover:bg-[#742222]"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Storage recovery warning banner (surfaces corrupted/skipped records honestly) */}
      {storageWarnings.length > 0 && (
        <div
          role="alert"
          className="border-b border-[#8C5828]/25 bg-[#F7EFE4] px-6 py-2.5 text-xs text-[#6B421C]"
        >
          <div className="mx-auto flex max-w-6xl items-start justify-between gap-4 sm:px-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-medium">Local storage recovery notice:</p>
                {storageWarnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStorageWarnings([])}
              className="font-medium underline-offset-2 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Dismissible feedback banner */}
      {bannerNotice && (
        <div
          role={bannerNotice.tone === 'error' ? 'alert' : 'status'}
          className={`border-b px-6 py-2.5 text-xs ${
            bannerNotice.tone === 'error'
              ? 'border-[#8C2D2D]/25 bg-[#8C2D2D]/8 text-[#6E2222]'
              : bannerNotice.tone === 'success'
                ? 'border-[#1B4D3E]/25 bg-[#1B4D3E]/8 text-[#1B4D3E]'
                : 'border-[#1E3A5F]/20 bg-[#1E3A5F]/6 text-[#1E3A5F]'
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:px-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {bannerNotice.text}
            </span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="font-medium underline-offset-2 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {screen === 'home' && (
          <HomeView
            destinations={destinations}
            currentUser={currentUser}
            authHydrating={authHydrating}
            onSelectCategory={handleSelectCategory}
            onExploreAsGuest={() => navigateScreen('explore')}
            onOpenAuth={(mode, targetRole) =>
              setAuthModal({ open: true, mode, targetRole: targetRole ?? null })
            }
            onLogout={handleLogout}
            onSelectDestination={setDrawerDestId}
          />
        )}

        {screen === 'explore' && (
          <ExploreView
            destinations={destinations}
            bookmarks={progress.bookmarks}
            query={filterQuery}
            selectedRegion={filterRegion}
            selectedCategory={filterCategory}
            savedOnly={savedOnly}
            onQueryChange={setFilterQuery}
            onRegionChange={setFilterRegion}
            onCategoryChange={setFilterCategory}
            onSavedOnlyChange={setSavedOnly}
            onResetFilters={handleResetFilters}
            onSelectDestination={setDrawerDestId}
            onToggleBookmark={handleToggleBookmark}
            onOpenMap={() => navigateScreen('map')}
            onOpenLearn={() => navigateScreen('learn')}
            onGoHome={() => navigateScreen('home')}
          />
        )}

        {screen === 'map' && (
          <AtlasMapView
            destinations={destinations}
            bookmarks={progress.bookmarks}
            selectedId={mapSelectedId}
            query={filterQuery}
            regionFilter={filterRegion}
            categoryFilter={filterCategory}
            savedOnly={savedOnly}
            isLoadingDestinations={destinationsLoading}
            destinationsError={destinationsError}
            onQueryChange={setFilterQuery}
            onRegionChange={setFilterRegion}
            onCategoryChange={setFilterCategory}
            onSavedOnlyChange={setSavedOnly}
            onResetFilters={handleResetFilters}
            onSelectPin={setMapSelectedId}
            onOpenDrawer={setDrawerDestId}
          />
        )}

        {screen === 'safety' && (
          <SafetyView
            currentUser={currentUser}
            destinations={destinations}
            alerts={alerts}
            onAddAlert={handleAddAlert}
            onRequestSignIn={() => setAuthModal({ open: true, mode: 'login', targetRole: null })}
            onRunSafetyCheck={handleRunSafetyCheck}
            onOpenDestination={setDrawerDestId}
          />
        )}

        {screen === 'learn' && (
          <LearnView
            progress={progress}
            questions={learningQuestions}
            flashcards={learningFlashcards}
            isLoading={learningLoading}
            loadError={learningError}
            creditsState={creditsState}
            onRetryLoad={loadLearningContent}
            onAnswerQuestion={handleAnswerQuestion}
            onReviewFlashcard={handleReviewFlashcard}
            onCompleteQuizForCredits={handleCompleteQuizForCredits}
          />
        )}

        {screen === 'dashboard' && authHydrating && !currentUser && (
          <div className="mx-auto max-w-3xl px-6 py-16 text-center">
            <p className="font-serif text-xl text-[#1C1917]">Restoring your session…</p>
            <p className="mt-2 text-sm text-[#57534E]">
              Verifying your account profile and assigned roles.
            </p>
          </div>
        )}

        {screen === 'dashboard' && currentUser && (
          <>
            {activeRole === 'student' && canAccessDashboardRole(currentUser, 'student') && (
              <StudentDashboard
                user={currentUser}
                progress={progress}
                creditsState={creditsState}
                creditsLoading={creditsLoading}
                questions={learningQuestions}
                flashcards={learningFlashcards}
                isLoading={learningLoading}
                loadError={learningError}
                onRetryLoad={loadLearningContent}
                onStartVerification={setVerificationFlow}
                onAnswerQuestion={handleAnswerQuestion}
                onReviewFlashcard={handleReviewFlashcard}
                onCompleteQuizForCredits={handleCompleteQuizForCredits}
              />
            )}

            {activeRole === 'traveller' && (
              <div>
                <section className="mx-auto max-w-6xl px-6 pt-8 sm:px-8">
                  <div className="flex flex-col gap-4 rounded-lg border border-[#E6E0D5] bg-white p-6 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#57534E]">
                        <Compass className="h-4 w-4 text-[#1E3A5F]" />
                        <span>Traveller / Visitor Workspace</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            currentUser.roles.traveller === 'verified'
                              ? 'font-medium text-[#1B4D3E]'
                              : 'text-[#57534E]'
                          }
                        >
                          {currentUser.roles.traveller === 'verified'
                            ? 'Verified Visitor (Simulated)'
                            : 'General Visitor'}
                        </span>
                      </div>
                      <h2 className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
                        {currentUser.roles.traveller === 'verified'
                          ? 'Simulated visitor badge active — visit evidence still required for reviews'
                          : 'Explore freely—complete simulated verification when ready to submit reviews'}
                      </h2>
                      <p className="mt-1 text-sm text-[#57534E]">
                        {progress.bookmarks.length} saved bookmark
                        {progress.bookmarks.length === 1 ? '' : 's'} · Access destination maps,
                        unverified safety guides, and approved community reviews below.
                      </p>
                    </div>
                    {currentUser.roles.traveller !== 'verified' && !currentUser.isDemo ? (
                      <button
                        type="button"
                        onClick={() => setVerificationFlow('identity_visitor')}
                        className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] whitespace-nowrap shrink-0"
                      >
                        Verify Visitor Identity
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : currentUser.roles.traveller === 'verified' ? (
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#1B4D3E] whitespace-nowrap shrink-0">
                        <CheckCircle2 className="h-4 w-4" />
                        Simulated Ref: {currentUser.verifications.identityRef ?? 'SIM-ID'}
                      </div>
                    ) : null}
                  </div>
                  <div className="mt-4">
                    <YathraCreditsWallet
                      creditsState={creditsState}
                      loading={creditsLoading}
                      title="Traveller Yathra Credits Wallet"
                    />
                  </div>
                </section>
                <ExploreView
                  destinations={destinations}
                  bookmarks={progress.bookmarks}
                  query={filterQuery}
                  selectedRegion={filterRegion}
                  selectedCategory={filterCategory}
                  savedOnly={savedOnly}
                  onQueryChange={setFilterQuery}
                  onRegionChange={setFilterRegion}
                  onCategoryChange={setFilterCategory}
                  onSavedOnlyChange={setSavedOnly}
                  onResetFilters={handleResetFilters}
                  onSelectDestination={setDrawerDestId}
                  onToggleBookmark={handleToggleBookmark}
                  onOpenMap={() => navigateScreen('map')}
                  onOpenLearn={() => navigateScreen('learn')}
                  onGoHome={() => navigateScreen('home')}
                />
              </div>
            )}

            {activeRole === 'contributor' && (
              <ContributorDashboard
                key={currentUser.id}
                user={currentUser}
                destinations={destinations}
                submissions={submissions}
                creditsState={creditsState}
                creditsLoading={creditsLoading}
                onStartVerification={setVerificationFlow}
                onSubmitDestination={handleSubmitDestination}
                onSubmitPhotoContribution={handleSubmitPhotoContribution}
                onUpdateSubmission={handleUpdateSubmission}
              />
            )}

            {activeRole === 'reviewer' && (
              <ReviewerDashboard
                key={currentUser.id}
                user={currentUser}
                destinations={destinations}
                reviews={reviews}
                onStartVerification={setVerificationFlow}
                onSubmitReview={handleSubmitReview}
                onUpdateReview={handleUpdateReview}
                onDeleteReview={handleDeleteReview}
              />
            )}

            {activeRole === 'admin' && isAuthorizedAdmin(currentUser) && (
              <AdminDashboard
                user={currentUser}
                destinations={destinations}
                submissions={submissions}
                reviews={reviews}
                alerts={alerts}
                govtRequests={govtRequests}
                creditSubmissions={adminCreditSubmissions}
                creditTransactions={adminCreditTransactions}
                onModerateSubmission={handleModerateSubmission}
                onModerateReview={handleModerateReview}
                onModerateAlert={handleModerateAlert}
                onDeleteAlert={handleDeleteAlert}
                onUpdateGovtRequest={handleUpdateGovtRequest}
                onModerateCreditSubmission={handleModerateCreditSubmission}
                onReverseCreditTransaction={handleReverseCreditTransaction}
                onRequestResetData={() => setResetConfirmOpen(true)}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#E6E0D5] bg-[#F2EFE9]/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-8 text-xs text-[#57534E] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-serif text-sm text-[#1C1917]">Bharat Yathra</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigateScreen('home')}
              className="hover:text-[#1E3A5F]"
            >
              Role Entry Home
            </button>
            <span aria-hidden="true">·</span>
            {canSubmitDestination(currentUser) ? (
              <button
                type="button"
                onClick={handleOpenSubmitPlace}
                className="hover:text-[#1E3A5F]"
              >
                Submit a Place
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectCategory('contributor')}
                className="hover:text-[#1E3A5F]"
              >
                Become a Contributor
              </button>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleSelectCategory('admin')}
              className="hover:text-[#1E3A5F]"
            >
              Moderator Sign In
            </button>
            {isSuperAdmin(currentUser) && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-[#8C2D2D]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Demo Data
                </button>
              </>
            )}
          </div>
          <p>
            Frontend prototype: auth, RBAC, and identity checks are simulated in browser
            localStorage (not a secure backend). No raw Aadhaar, passport, or biometric data is stored.
          </p>
        </div>
      </footer>

      <DestinationDrawer
        destination={activeDrawerDestination}
        currentUser={currentUser}
        reviews={reviews}
        onClose={() => setDrawerDestId(null)}
        isBookmarked={
          activeDrawerDestination ? progress.bookmarks.includes(activeDrawerDestination.id) : false
        }
        onToggleBookmark={handleToggleBookmark}
        isVerified={
          activeDrawerDestination
            ? progress.verifiedIds.includes(activeDrawerDestination.id)
            : false
        }
        onVerify={handleVerifyDestination}
        onAddFieldNote={handleAddFieldNote}
        onEditFieldNote={handleEditFieldNote}
        onDeleteFieldNote={handleDeleteFieldNote}
        onViewOnMap={(id) => {
          setDrawerDestId(null);
          setMapSelectedId(id);
          navigateScreen('map');
        }}
      />

      <ContributeModal
        isOpen={contributeOpen}
        user={currentUser}
        destinations={destinations}
        submissions={submissions}
        onClose={() => setContributeOpen(false)}
        onRequestAuthOrVerification={() => {
          setContributeOpen(false);
          if (!currentUser) {
            setAuthModal({ open: true, mode: 'signup', targetRole: 'contributor' });
          } else {
            setVerificationFlow('contributor_face_auth');
          }
        }}
        onSubmit={handleSubmitDestination}
      />

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        targetRole={authModal.targetRole}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onAuthSuccess={handlePublicAuthSuccess}
        onRequestGovtAdmin={handleRequestGovtAdmin}
      />

      <AdminLoginModal
        isOpen={adminLoginOpen}
        onClose={() => setAdminLoginOpen(false)}
        onAdminLoginSuccess={handleAdminLoginSuccess}
      />

      <VerificationModal
        flow={verificationFlow}
        user={currentUser}
        onClose={() => setVerificationFlow(null)}
        onApplyVerification={handleApplyVerification}
        onRequestGovtAdmin={handleRequestGovtAdmin}
      />

      <RoleHubModal
        isOpen={roleHubOpen}
        user={currentUser}
        onClose={() => setRoleHubOpen(false)}
        onOpenRole={(role) => {
          if (!canAccessDashboardRole(currentUser, role)) return;
          setActiveRole(role);
          navigateScreen('dashboard');
        }}
        onStartVerification={setVerificationFlow}
        onActivateBasicStudent={() => {
          if (!currentUser) return;
          if (currentUser.authProvider === 'supabase') {
            showNotice(
              'info',
              'Student role upgrades require backend verification; explore the Learn tab freely as a Traveller.',
            );
            return;
          }
          updateCurrentUser((u) => ({
            ...u,
            roles: { ...u.roles, student: 'basic' },
          }));
          setActiveRole('student');
          navigateScreen('dashboard');
        }}
        onActivateBasicReviewer={() => {
          if (!currentUser) return;
          if (currentUser.authProvider === 'supabase') {
            showNotice(
              'info',
              'Reviewer privileges require backend approval and cannot be self-activated.',
            );
            return;
          }
          if (!currentUser.verifications.phoneVerified) {
            setVerificationFlow('phone_otp');
            return;
          }
          updateCurrentUser((u) => ({
            ...u,
            roles: { ...u.roles, reviewer: 'basic' },
          }));
          setActiveRole('reviewer');
          navigateScreen('dashboard');
        }}
      />

      <ConfirmDialog
        isOpen={resetConfirmOpen}
        title="Reset all local prototype data?"
        message="This clears all local accounts, credentials, submissions, reviews, alerts, bookmarks, and per-account progress stored in this browser and restores the initial sample dataset. This action cannot be undone."
        confirmLabel="Reset Demo Data"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleResetDemoData}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}

export default App;
