import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ArrowRight, Compass, RotateCcw, AlertCircle } from 'lucide-react';
import type { Category, Destination, ExplorerProgress, Region, SafetyAlert } from './types';
import type {
  AppScreen,
  DestinationSubmission,
  GovtAdminRequest,
  PrototypeAuthCredential,
  ReviewSubmission,
  RoleCategory,
  SubmissionStatus,
  UserAccount,
  VerificationFlowKind,
} from './types/rbac';
import { INITIAL_DESTINATIONS, INITIAL_SAFETY_ALERTS } from './data/destinations';
import {
  INITIAL_GOVT_REQUESTS,
  INITIAL_REVIEWS,
  INITIAL_SUBMISSIONS,
} from './data/rbacSeed';
import {
  deduplicateById,
  isRecord,
  safeLoadJson,
  safeRemoveKey,
  safeSaveJson,
} from './utils/storage';
import {
  canAccessDashboardRole,
  canManageGovtAdmins,
  canModerateDestination,
  isAuthorizedAdmin,
  isSuperAdmin,
} from './utils/permissions';
import { HomeView } from './components/HomeView';
import { ExploreView } from './components/ExploreView';
import { AtlasMapView } from './components/AtlasMapView';
import { SafetyView } from './components/SafetyView';
import { LearnView } from './components/LearnView';
import { DestinationDrawer } from './components/DestinationDrawer';
import { ContributeModal } from './components/ContributeModal';
import { AuthModal } from './components/AuthModal';
import { VerificationModal } from './components/VerificationModal';
import { RoleHubModal } from './components/RoleHubModal';
import { RoleDashboardHeader } from './components/RoleDashboardHeader';
import { StudentDashboard } from './components/StudentDashboard';
import { ContributorDashboard } from './components/ContributorDashboard';
import { ReviewerDashboard } from './components/ReviewerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { ConfirmDialog } from './components/ConfirmDialog';

// Versioned localStorage keys for non-sensitive prototype persistence (NOT a secure database)
const STORAGE_DESTS = 'bharath_yathra_destinations_v2';
const STORAGE_ALERTS = 'bharath_yathra_alerts_v2';
const STORAGE_PROGRESS = 'bharath_yathra_progress_v2';
const STORAGE_ACCOUNTS = 'bharath_yathra_accounts_v2';
const STORAGE_CREDENTIALS = 'bharath_yathra_credentials_v2';
const STORAGE_SESSION = 'bharath_yathra_session_user_id_v2';
const STORAGE_SUBS = 'bharath_yathra_submissions_v2';
const STORAGE_REVIEWS = 'bharath_yathra_reviews_v2';
const STORAGE_GOVT = 'bharath_yathra_govt_requests_v2';

const DEFAULT_PROGRESS: ExplorerProgress = {
  xp: 0,
  streak: 0,
  completedQuizIds: [],
  answeredQuizIds: [],
  bookmarks: [],
  rewardedBookmarkIds: [],
  verifiedIds: [],
  safetyChecksRun: 0,
  rewardedSafetyCheckDestIds: [],
  contributionsCount: 0,
  reviewedFlashcardIds: [],
};

function isDestinationArray(val: unknown): val is Destination[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.state === 'string' &&
        isRecord(item.coordinates) &&
        typeof item.coordinates.lat === 'number' &&
        typeof item.coordinates.lon === 'number' &&
        isRecord(item.safety),
    )
  );
}

function isAlertArray(val: unknown): val is SafetyAlert[] {
  return (
    Array.isArray(val) &&
    val.every((item) => isRecord(item) && typeof item.id === 'string' && typeof item.title === 'string')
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

function isAccountArray(val: unknown): val is UserAccount[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.email === 'string' &&
        isRecord(item.roles) &&
        isRecord(item.verifications),
    )
  );
}

function isCredentialArray(val: unknown): val is PrototypeAuthCredential[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.accountId === 'string' &&
        typeof item.email === 'string' &&
        typeof item.passwordHash === 'string',
    )
  );
}

function isSubmissionArray(val: unknown): val is DestinationSubmission[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.state === 'string',
    )
  );
}

function isReviewArray(val: unknown): val is ReviewSubmission[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.destinationId === 'string' &&
        typeof item.comment === 'string',
    )
  );
}

function isGovtRequestArray(val: unknown): val is GovtAdminRequest[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.officialEmail === 'string',
    )
  );
}

function isStringOrNull(val: unknown): val is string | null {
  return val === null || typeof val === 'string';
}

function normalizeLoadedProgress(raw: ExplorerProgress): ExplorerProgress {
  return {
    xp: Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    streak: Number.isFinite(raw.streak) ? Math.max(0, raw.streak) : 0,
    completedQuizIds: Array.from(new Set(raw.completedQuizIds ?? [])),
    answeredQuizIds: Array.from(new Set(raw.answeredQuizIds ?? raw.completedQuizIds ?? [])),
    bookmarks: Array.from(new Set(raw.bookmarks ?? [])),
    rewardedBookmarkIds: Array.from(new Set(raw.rewardedBookmarkIds ?? raw.bookmarks ?? [])),
    verifiedIds: Array.from(new Set(raw.verifiedIds ?? [])),
    safetyChecksRun: Number.isFinite(raw.safetyChecksRun) ? Math.max(0, raw.safetyChecksRun) : 0,
    rewardedSafetyCheckDestIds: Array.from(new Set(raw.rewardedSafetyCheckDestIds ?? [])),
    contributionsCount: Number.isFinite(raw.contributionsCount) ? Math.max(0, raw.contributionsCount) : 0,
    reviewedFlashcardIds: Array.from(new Set(raw.reviewedFlashcardIds ?? [])),
  };
}

function normalizeLoadedDestinations(raw: Destination[]): Destination[] {
  const imageMap = new Map(INITIAL_DESTINATIONS.map((d) => [d.id, d.image]));
  const sampleMap = new Map(INITIAL_DESTINATIONS.map((d) => [d.id, d.isSampleData]));
  const districtMap = new Map(INITIAL_DESTINATIONS.map((d) => [d.id, d.district]));

  return deduplicateById(raw).map((d) => ({
    ...d,
    district: d.district || districtMap.get(d.id) || 'Not specified',
    image: imageMap.get(d.id) ?? d.image,
    isSampleData: typeof d.isSampleData === 'boolean' ? d.isSampleData : sampleMap.get(d.id) ?? false,
    safety: {
      ...d.safety,
      safetyVerified: typeof d.safety.safetyVerified === 'boolean' ? d.safety.safetyVerified : false,
      overall: typeof d.safety.overall === 'number' ? d.safety.overall : null,
      daylight: typeof d.safety.daylight === 'number' ? d.safety.daylight : null,
      soloComfort: typeof d.safety.soloComfort === 'number' ? d.safety.soloComfort : null,
      connectivity: typeof d.safety.connectivity === 'number' ? d.safety.connectivity : null,
      medicalAccess: typeof d.safety.medicalAccess === 'number' ? d.safety.medicalAccess : null,
    },
  }));
}

export function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [activeRole, setActiveRole] = useState<RoleCategory>('traveller');
  const [bannerNotice, setBannerNotice] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const [destinations, setDestinations] = useState<Destination[]>(() => {
    const saved = safeLoadJson<Destination[] | null>(STORAGE_DESTS, null, (v): v is Destination[] | null =>
      v === null || isDestinationArray(v),
    );
    if (!saved || saved.length === 0) return INITIAL_DESTINATIONS;
    return normalizeLoadedDestinations(saved);
  });

  const [alerts, setAlerts] = useState<SafetyAlert[]>(() =>
    deduplicateById(safeLoadJson(STORAGE_ALERTS, INITIAL_SAFETY_ALERTS, isAlertArray)),
  );

  const [progress, setProgress] = useState<ExplorerProgress>(() =>
    normalizeLoadedProgress(safeLoadJson(STORAGE_PROGRESS, DEFAULT_PROGRESS, isProgressObject)),
  );

  // Single-account multi-role registry (no pre-seeded insecure Super Admin account)
  const [accounts, setAccounts] = useState<UserAccount[]>(() =>
    deduplicateById(safeLoadJson(STORAGE_ACCOUNTS, [] as UserAccount[], isAccountArray)),
  );
  const [credentials, setCredentials] = useState<PrototypeAuthCredential[]>(() =>
    safeLoadJson(STORAGE_CREDENTIALS, [] as PrototypeAuthCredential[], isCredentialArray),
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    safeLoadJson(STORAGE_SESSION, null, isStringOrNull),
  );

  const currentUser = useMemo(
    () => (sessionUserId ? accounts.find((a) => a.id === sessionUserId) ?? null : null),
    [accounts, sessionUserId],
  );

  const hasClaimedSuperAdmin = useMemo(
    () => accounts.some((a) => a.roles.admin === 'super_admin'),
    [accounts],
  );

  const [submissions, setSubmissions] = useState<DestinationSubmission[]>(() =>
    deduplicateById(
      safeLoadJson(STORAGE_SUBS, INITIAL_SUBMISSIONS, isSubmissionArray).map((s) => ({
        ...s,
        district: s.district || 'Not specified',
        mediaAuthenticated: false,
        history: Array.isArray(s.history) ? s.history : [],
      })),
    ),
  );

  const [reviews, setReviews] = useState<ReviewSubmission[]>(() =>
    deduplicateById(
      safeLoadJson(STORAGE_REVIEWS, INITIAL_REVIEWS, isReviewArray).map((r) => ({
        ...r,
        evidenceAuthenticated: false,
      })),
    ),
  );

  const [govtRequests, setGovtRequests] = useState<GovtAdminRequest[]>(() =>
    deduplicateById(safeLoadJson(STORAGE_GOVT, INITIAL_GOVT_REQUESTS, isGovtRequestArray)),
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
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(INITIAL_DESTINATIONS[0]?.id ?? null);
  const [contributeOpen, setContributeOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: 'login' | 'signup';
    targetRole: RoleCategory | null;
  }>({ open: false, mode: 'login', targetRole: null });
  const [verificationFlow, setVerificationFlow] = useState<VerificationFlowKind | null>(null);
  const [roleHubOpen, setRoleHubOpen] = useState(false);

  // Persist non-sensitive prototype state to browser localStorage
  useEffect(() => {
    safeSaveJson(STORAGE_DESTS, destinations);
  }, [destinations]);
  useEffect(() => {
    safeSaveJson(STORAGE_ALERTS, alerts);
  }, [alerts]);
  useEffect(() => {
    safeSaveJson(STORAGE_PROGRESS, progress);
  }, [progress]);
  useEffect(() => {
    safeSaveJson(STORAGE_ACCOUNTS, accounts);
  }, [accounts]);
  useEffect(() => {
    safeSaveJson(STORAGE_CREDENTIALS, credentials);
  }, [credentials]);
  useEffect(() => {
    if (sessionUserId) safeSaveJson(STORAGE_SESSION, sessionUserId);
    else safeRemoveKey(STORAGE_SESSION);
  }, [sessionUserId]);
  useEffect(() => {
    safeSaveJson(STORAGE_SUBS, submissions);
  }, [submissions]);
  useEffect(() => {
    safeSaveJson(STORAGE_REVIEWS, reviews);
  }, [reviews]);
  useEffect(() => {
    safeSaveJson(STORAGE_GOVT, govtRequests);
  }, [govtRequests]);

  // Clear stale session ID if account record no longer exists
  useEffect(() => {
    if (sessionUserId && !accounts.some((a) => a.id === sessionUserId)) {
      setSessionUserId(null);
    }
  }, [sessionUserId, accounts]);

  // Guard active role if user signs out or permissions change
  useEffect(() => {
    if (screen === 'dashboard') {
      if (!currentUser) {
        setScreen('home');
        return;
      }
      if (!canAccessDashboardRole(currentUser, activeRole)) {
        setActiveRole('traveller');
      }
    }
  }, [screen, currentUser, activeRole]);

  const showNotice = (tone: 'info' | 'success' | 'error', text: string) => {
    setBannerNotice({ tone, text });
  };

  const activeDrawerDestination = destinations.find((d) => d.id === drawerDestId) ?? null;

  const navigateScreen = (next: AppScreen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateCurrentUser = (updater: (user: UserAccount) => UserAccount) => {
    if (!sessionUserId) return;
    setAccounts((prev) => prev.map((a) => (a.id === sessionUserId ? updater(a) : a)));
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
        navigateScreen('dashboard');
      } else if (currentUser) {
        showNotice(
          'error',
          'Admin access requires an authorized Super Admin or approved Government Admin account. Sign in with an authorized account or submit a Government Admin request from Role Hub.',
        );
      } else {
        setAuthModal({ open: true, mode: 'login', targetRole: 'admin' });
      }
      return;
    }

    if (!currentUser) {
      setAuthModal({ open: true, mode: 'signup', targetRole: category });
      return;
    }

    // Signed-in user must already possess the role; otherwise open Role Hub / verification flow
    if (canAccessDashboardRole(currentUser, category)) {
      setActiveRole(category);
      navigateScreen('dashboard');
      return;
    }

    if (category === 'student') {
      if (!currentUser.verifications.emailVerified) {
        setVerificationFlow('email_otp');
      } else {
        setRoleHubOpen(true);
        showNotice(
          'info',
          'Activate Basic Student from Role Hub, or verify your school/college details to unlock Student access.',
        );
      }
      return;
    }

    if (category === 'contributor') {
      setVerificationFlow('contributor_face_auth');
      return;
    }

    if (category === 'reviewer') {
      setRoleHubOpen(true);
      showNotice(
        'info',
        'Complete email & phone simulation to activate Basic Reviewer, or stronger identity checks for Verified Reviewer.',
      );
    }
  };

  const handleRegisterAccount = (
    account: UserAccount,
    credential: PrototypeAuthCredential,
    targetRole: RoleCategory | null,
  ) => {
    setAccounts((prev) => [account, ...prev]);
    setCredentials((prev) => [credential, ...prev]);
    setSessionUserId(account.id);

    if (account.roles.admin === 'super_admin') {
      setActiveRole('admin');
      navigateScreen('dashboard');
      showNotice(
        'success',
        'Prototype Super Admin account created locally. First-run setup is now locked for this browser.',
      );
      return;
    }

    if (targetRole === 'contributor' && !account.roles.contributor) {
      setActiveRole('traveller');
      navigateScreen('dashboard');
      setVerificationFlow('contributor_face_auth');
      return;
    }

    if (targetRole === 'reviewer' && account.roles.reviewer === 'none') {
      setActiveRole('traveller');
      navigateScreen('dashboard');
      setRoleHubOpen(true);
      return;
    }

    if (targetRole && canAccessDashboardRole(account, targetRole)) {
      setActiveRole(targetRole);
      navigateScreen('dashboard');
      return;
    }

    setActiveRole('traveller');
    navigateScreen('dashboard');
  };

  const handleLoginSuccess = (account: UserAccount, targetRole: RoleCategory | null) => {
    setSessionUserId(account.id);
    setBannerNotice(null);

    if (targetRole === 'admin') {
      if (isAuthorizedAdmin(account)) {
        setActiveRole('admin');
        navigateScreen('dashboard');
      } else {
        setActiveRole('traveller');
        navigateScreen('dashboard');
        showNotice(
          'error',
          'Signed in, but this account does not hold Super Admin or approved Government Admin permissions.',
        );
      }
      return;
    }

    if (targetRole && canAccessDashboardRole(account, targetRole)) {
      setActiveRole(targetRole);
      navigateScreen('dashboard');
      return;
    }

    const defaultRole: RoleCategory = isAuthorizedAdmin(account)
      ? 'admin'
      : account.roles.contributor
        ? 'contributor'
        : account.roles.reviewer !== 'none'
          ? 'reviewer'
          : account.roles.student !== 'none'
            ? 'student'
            : 'traveller';

    setActiveRole(defaultRole);
    navigateScreen('dashboard');

    if (targetRole && !canAccessDashboardRole(account, targetRole)) {
      setRoleHubOpen(true);
      showNotice(
        'info',
        `Complete the ${targetRole} verification requirements to unlock that workspace.`,
      );
    }
  };

  const handleApplyVerification = (
    updater: (user: UserAccount) => UserAccount,
    nextRole?: 'student' | 'traveller' | 'contributor' | 'reviewer',
  ) => {
    updateCurrentUser(updater);
    if (nextRole) {
      setActiveRole(nextRole);
      navigateScreen('dashboard');
    }
    showNotice(
      'success',
      'Simulated verification state updated in local browser storage. Remember: real identity checks require backend API integration.',
    );
  };

  const handleRequestGovtAdmin = (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => {
    const applicantId = currentUser?.id ?? `applicant-${Date.now()}`;
    const req: GovtAdminRequest = {
      id: `gov-req-${Date.now()}`,
      userId: applicantId,
      applicantName: details.name,
      officialEmail: details.officialEmail,
      department: details.department,
      designation: details.designation,
      jurisdiction: details.jurisdiction,
      status: 'Pending Approval',
      requestedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };
    setGovtRequests((prev) => [req, ...prev]);
    if (currentUser && currentUser.roles.admin === 'none') {
      updateCurrentUser((u) => ({
        ...u,
        roles: { ...u.roles, admin: 'govt_pending' },
      }));
    }
    showNotice(
      'info',
      'Government Admin request queued for Super Admin approval. Ordinary users cannot self-activate admin access.',
    );
  };

  const handleLogout = () => {
    setSessionUserId(null);
    setActiveRole('traveller');
    setBannerNotice(null);
    navigateScreen('home');
  };

  // Reset Demo Data (confirmed via accessible dialog, never window.confirm)
  const handleResetDemoData = () => {
    [
      STORAGE_DESTS,
      STORAGE_ALERTS,
      STORAGE_PROGRESS,
      STORAGE_ACCOUNTS,
      STORAGE_CREDENTIALS,
      STORAGE_SESSION,
      STORAGE_SUBS,
      STORAGE_REVIEWS,
      STORAGE_GOVT,
    ].forEach(safeRemoveKey);

    setDestinations(INITIAL_DESTINATIONS);
    setAlerts(INITIAL_SAFETY_ALERTS);
    setProgress(DEFAULT_PROGRESS);
    setAccounts([]);
    setCredentials([]);
    setSessionUserId(null);
    setSubmissions(INITIAL_SUBMISSIONS);
    setReviews(INITIAL_REVIEWS);
    setGovtRequests(INITIAL_GOVT_REQUESTS);
    handleResetFilters();
    setMapSelectedId(INITIAL_DESTINATIONS[0]?.id ?? null);
    setDrawerDestId(null);
    setResetConfirmOpen(false);
    setActiveRole('traveller');
    navigateScreen('home');
    showNotice('info', 'All local prototype data has been reset to the clean sample catalog.');
  };

  // Anti-XP-farming bookmark toggle (XP awarded only once per destination ID)
  const handleToggleBookmark = (id: string) => {
    setProgress((prev) => {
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

  // One-time endorsement per destination per local browser profile
  const handleVerifyDestination = (id: string) => {
    if (progress.verifiedIds.includes(id)) return;
    setDestinations((prev) =>
      prev.map((d) => (d.id === id ? { ...d, verifications: d.verifications + 1 } : d)),
    );
    setProgress((prev) => ({
      ...prev,
      verifiedIds: [...prev.verifiedIds, id],
      xp: prev.xp + 15,
    }));
  };

  const handleAddFieldNote = (id: string, author: string, text: string) => {
    const cleanAuthor = author.trim() || currentUser?.name || 'Community Member';
    const cleanText = text.trim();
    if (cleanText.length < 10) return;

    setDestinations((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              fieldNotes: [
                {
                  id: `fn-${Date.now()}`,
                  author: cleanAuthor,
                  date: new Date().toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }),
                  text: cleanText,
                  helpful: 0,
                },
                ...d.fieldNotes,
              ],
            }
          : d,
      ),
    );
    setProgress((prev) => ({ ...prev, xp: prev.xp + 15 }));
  };

  const handleSubmitDestination = (submission: DestinationSubmission) => {
    const enriched: DestinationSubmission = {
      ...submission,
      mediaAuthenticated: false,
      history: submission.history.length
        ? submission.history
        : [
            {
              id: `hist-${Date.now()}`,
              status: submission.status,
              note: 'Submitted for Moderation Review',
              actor: submission.submittedByName,
              timestamp: new Date().toLocaleString('en-IN'),
            },
          ],
    };
    setSubmissions((prev) => [enriched, ...prev]);
    setProgress((prev) => ({
      ...prev,
      contributionsCount: prev.contributionsCount + 1,
      xp: prev.xp + 60,
    }));
    showNotice(
      'success',
      `"${submission.name}" submitted to the moderation queue. Content approval does not automatically mark the site safe.`,
    );
  };

  const handleUpdateSubmission = (updated: DestinationSubmission) => {
    setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    showNotice('success', `Revised submission "${updated.name}" returned to Pending Review.`);
  };

  const handleModerateSubmission = (id: string, status: SubmissionStatus, note: string) => {
    if (!isAuthorizedAdmin(currentUser)) {
      showNotice('error', 'Only authorized administrators can moderate destination submissions.');
      return;
    }

    const target = submissions.find((s) => s.id === id);
    if (!target) return;

    if (!canModerateDestination(currentUser, target.state)) {
      showNotice(
        'error',
        `Your Government Admin jurisdiction (${currentUser?.govtJurisdiction ?? 'none'}) cannot moderate destinations in ${target.state}.`,
      );
      return;
    }

    const cleanNote = note.trim();
    if ((status === 'Rejected' || status === 'Changes Requested') && cleanNote.length < 8) {
      showNotice('error', 'Provide a clear moderator reason (at least 8 characters).');
      return;
    }

    let publishedId = target.publishedDestinationId;

    // Content approval publishes heritage info ONLY — safety remains explicitly unverified (no invented scores/hospitals)
    if (status === 'Approved' && !publishedId) {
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
                id: `fn-${Date.now()}`,
                author: target.submittedByName,
                date: 'Submitted with listing',
                text: target.safetyNotes,
                helpful: 0,
              },
            ]
          : [],
      };
      setDestinations((prev) => deduplicateById([publishedDest, ...prev]));
    }

    const entry = {
      id: `hist-${Date.now()}`,
      status,
      note: cleanNote || `Status updated to ${status}`,
      actor: currentUser?.name ?? 'Admin',
      timestamp: new Date().toLocaleString('en-IN'),
    };

    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status,
              moderatorNote: cleanNote || s.moderatorNote,
              moderatedBy: currentUser?.name ?? 'Admin',
              publishedDestinationId: publishedId,
              history: [...(s.history ?? []), entry],
            }
          : s,
      ),
    );
  };

  const handleSubmitReview = (review: ReviewSubmission) => {
    setReviews((prev) => [
      { ...review, evidenceAuthenticated: false },
      ...prev,
    ]);
    setProgress((prev) => ({ ...prev, xp: prev.xp + 20 }));
    showNotice('success', 'Review submitted for moderation. Evidence is marked unauthenticated pending review.');
  };

  const handleModerateReview = (id: string, status: SubmissionStatus, note?: string) => {
    if (!isAuthorizedAdmin(currentUser)) {
      showNotice('error', 'Only authorized administrators can moderate reviews.');
      return;
    }
    setReviews((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              moderatorNote: note?.trim() || r.moderatorNote,
            }
          : r,
      ),
    );
  };

  const handleAddAlert = (alert: SafetyAlert) => {
    setAlerts((prev) => [alert, ...prev]);
    setProgress((prev) => ({ ...prev, xp: prev.xp + 15 }));
  };

  const handleDeleteAlert = (id: string) => {
    if (!isAuthorizedAdmin(currentUser)) return;
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleUpdateGovtRequest = (id: string, status: GovtAdminRequest['status']) => {
    if (!canManageGovtAdmins(currentUser)) {
      showNotice('error', 'Only Super Admin can approve, reject, or revoke Government Admin access.');
      return;
    }
    const targetReq = govtRequests.find((g) => g.id === id);
    if (!targetReq) return;

    setGovtRequests((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status,
              reviewedBy: currentUser?.name ?? 'Super Admin',
              reviewedAt: new Date().toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            }
          : g,
      ),
    );

    // Keep linked account role and jurisdiction synchronized
    setAccounts((prev) =>
      prev.map((acc) => {
        if (
          acc.id !== targetReq.userId &&
          acc.email.toLowerCase() !== targetReq.officialEmail.toLowerCase()
        ) {
          return acc;
        }
        if (acc.roles.admin === 'super_admin') return acc;
        if (status === 'Approved') {
          return {
            ...acc,
            roles: { ...acc.roles, admin: 'govt_admin' },
            govtJurisdiction: targetReq.jurisdiction,
          };
        }
        return {
          ...acc,
          roles: { ...acc.roles, admin: 'none' },
          govtJurisdiction: undefined,
        };
      }),
    );
  };

  // Accurate quiz tracking & anti-XP-farming
  const handleAnswerQuestion = (questionId: string, isCorrect: boolean, xpValue: number) => {
    setProgress((prev) => {
      const alreadyMastered = prev.completedQuizIds.includes(questionId);
      const answeredQuizIds = prev.answeredQuizIds.includes(questionId)
        ? prev.answeredQuizIds
        : [...prev.answeredQuizIds, questionId];

      if (isCorrect && !alreadyMastered) {
        return {
          ...prev,
          xp: prev.xp + xpValue,
          streak: prev.streak + 1,
          completedQuizIds: [...prev.completedQuizIds, questionId],
          answeredQuizIds,
        };
      }
      return {
        ...prev,
        streak: isCorrect ? prev.streak : 0,
        answeredQuizIds,
      };
    });
  };

  const handleReviewFlashcard = (cardId: string) => {
    setProgress((prev) => {
      if (prev.reviewedFlashcardIds.includes(cardId)) return prev;
      return {
        ...prev,
        reviewedFlashcardIds: [...prev.reviewedFlashcardIds, cardId],
        xp: prev.xp + 10,
      };
    });
  };

  // Award safety checklist XP at most once per destination
  const handleRunSafetyCheck = (destinationId: string) => {
    setProgress((prev) => {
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

  const navItems: { id: Exclude<AppScreen, 'home' | 'dashboard'>; label: string }[] = [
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

          {currentUser ? (
            <button
              type="button"
              onClick={() => navigateScreen('dashboard')}
              className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0 sm:text-sm"
            >
              Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModal({ open: true, mode: 'login', targetRole: null })}
              className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0 sm:text-sm"
            >
              Sign In
            </button>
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
            setActiveRole(role);
          }}
          onOpenRoleHub={() => setRoleHubOpen(true)}
          onLogout={handleLogout}
        />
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
            onSelectCategory={handleSelectCategory}
            onExploreAsGuest={() => navigateScreen('explore')}
            onOpenAuth={(mode, targetRole) =>
              setAuthModal({ open: true, mode, targetRole: targetRole ?? null })
            }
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
          />
        )}

        {screen === 'map' && (
          <AtlasMapView
            destinations={destinations}
            selectedId={mapSelectedId}
            query={filterQuery}
            regionFilter={filterRegion}
            categoryFilter={filterCategory}
            onQueryChange={setFilterQuery}
            onRegionChange={setFilterRegion}
            onCategoryChange={setFilterCategory}
            onResetFilters={handleResetFilters}
            onSelectPin={setMapSelectedId}
            onOpenDrawer={setDrawerDestId}
          />
        )}

        {screen === 'safety' && (
          <SafetyView
            destinations={destinations}
            alerts={alerts}
            onAddAlert={handleAddAlert}
            onRunSafetyCheck={handleRunSafetyCheck}
            onOpenDestination={setDrawerDestId}
          />
        )}

        {screen === 'learn' && (
          <LearnView
            progress={progress}
            onAnswerQuestion={handleAnswerQuestion}
            onReviewFlashcard={handleReviewFlashcard}
          />
        )}

        {screen === 'dashboard' && currentUser && (
          <>
            {activeRole === 'student' && canAccessDashboardRole(currentUser, 'student') && (
              <StudentDashboard
                user={currentUser}
                progress={progress}
                onStartVerification={setVerificationFlow}
                onAnswerQuestion={handleAnswerQuestion}
                onReviewFlashcard={handleReviewFlashcard}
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
                        unverified safety guides, and community notes below.
                      </p>
                    </div>
                    {currentUser.roles.traveller !== 'verified' ? (
                      <button
                        type="button"
                        onClick={() => setVerificationFlow('identity_visitor')}
                        className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] whitespace-nowrap shrink-0"
                      >
                        Verify Visitor Identity
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#1B4D3E] whitespace-nowrap shrink-0">
                        <CheckCircle2 className="h-4 w-4" />
                        Simulated Ref: {currentUser.verifications.identityRef ?? 'SIM-ID'}
                      </div>
                    )}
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
                />
              </div>
            )}

            {activeRole === 'contributor' && (
              <ContributorDashboard
                user={currentUser}
                destinations={destinations}
                submissions={submissions}
                onStartVerification={setVerificationFlow}
                onSubmitDestination={handleSubmitDestination}
                onUpdateSubmission={handleUpdateSubmission}
              />
            )}

            {activeRole === 'reviewer' && (
              <ReviewerDashboard
                user={currentUser}
                destinations={destinations}
                reviews={reviews}
                onStartVerification={setVerificationFlow}
                onSubmitReview={handleSubmitReview}
              />
            )}

            {activeRole === 'admin' && isAuthorizedAdmin(currentUser) && (
              <AdminDashboard
                user={currentUser}
                submissions={submissions}
                reviews={reviews}
                alerts={alerts}
                govtRequests={govtRequests}
                onModerateSubmission={handleModerateSubmission}
                onModerateReview={handleModerateReview}
                onDeleteAlert={handleDeleteAlert}
                onUpdateGovtRequest={handleUpdateGovtRequest}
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
            <button
              type="button"
              onClick={() => {
                if (currentUser?.roles.contributor) {
                  setActiveRole('contributor');
                  navigateScreen('dashboard');
                } else {
                  setContributeOpen(true);
                }
              }}
              className="hover:text-[#1E3A5F]"
            >
              Submit a Place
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
        onViewOnMap={(id) => {
          setDrawerDestId(null);
          setMapSelectedId(id);
          navigateScreen('map');
        }}
      />

      <ContributeModal
        isOpen={contributeOpen}
        destinations={destinations}
        submissions={submissions}
        defaultAuthor={currentUser?.name ?? ''}
        onClose={() => setContributeOpen(false)}
        onSubmit={handleSubmitDestination}
      />

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        targetRole={authModal.targetRole}
        accounts={accounts}
        credentials={credentials}
        hasClaimedSuperAdmin={hasClaimedSuperAdmin}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onRegisterAccount={handleRegisterAccount}
        onLoginSuccess={handleLoginSuccess}
        onRequestGovtAdmin={handleRequestGovtAdmin}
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
          if (!currentUser || !currentUser.verifications.emailVerified) {
            setVerificationFlow('email_otp');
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
          if (!currentUser.verifications.emailVerified || !currentUser.verifications.phoneVerified) {
            setVerificationFlow('email_otp');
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
        message="This clears all local accounts, credentials, submissions, reviews, alerts, bookmarks, and learning progress stored in this browser and restores the initial sample dataset. This action cannot be undone."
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
