import { useEffect, useState } from 'react';
import { CheckCircle2, ArrowRight, Compass } from 'lucide-react';
import type { Destination, ExplorerProgress, SafetyAlert } from './types';
import type {
  AppScreen,
  DestinationSubmission,
  GovtAdminRequest,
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

const STORAGE_DESTS = 'bharath_yathra_destinations_v1';
const STORAGE_ALERTS = 'bharath_yathra_alerts_v1';
const STORAGE_PROGRESS = 'bharath_yathra_progress_v1';
const STORAGE_USER = 'bharath_yathra_user_v1';
const STORAGE_SUBS = 'bharath_yathra_submissions_v1';
const STORAGE_REVIEWS = 'bharath_yathra_reviews_v1';
const STORAGE_GOVT = 'bharath_yathra_govt_requests_v1';

const DEFAULT_PROGRESS: ExplorerProgress = {
  xp: 20,
  streak: 1,
  completedQuizIds: [],
  bookmarks: ['gandikota-gorge'],
  verifiedIds: [],
  safetyChecksRun: 0,
  contributionsCount: 0,
  reviewedFlashcardIds: [],
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [activeRole, setActiveRole] = useState<RoleCategory>('traveller');

  const [destinations, setDestinations] = useState<Destination[]>(() => {
    const saved = loadFromStorage<Destination[] | null>(STORAGE_DESTS, null);
    if (!saved || saved.length === 0) return INITIAL_DESTINATIONS;
    const imageMap = new Map(INITIAL_DESTINATIONS.map((d) => [d.id, d.image]));
    return saved.map((d) => ({
      ...d,
      image: imageMap.get(d.id) ?? d.image,
    }));
  });
  const [alerts, setAlerts] = useState<SafetyAlert[]>(() =>
    loadFromStorage(STORAGE_ALERTS, INITIAL_SAFETY_ALERTS),
  );
  const [progress, setProgress] = useState<ExplorerProgress>(() =>
    loadFromStorage(STORAGE_PROGRESS, DEFAULT_PROGRESS),
  );

  // Single-account multi-role & moderation state
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    loadFromStorage<UserAccount | null>(STORAGE_USER, null),
  );
  const [submissions, setSubmissions] = useState<DestinationSubmission[]>(() =>
    loadFromStorage(STORAGE_SUBS, INITIAL_SUBMISSIONS),
  );
  const [reviews, setReviews] = useState<ReviewSubmission[]>(() =>
    loadFromStorage(STORAGE_REVIEWS, INITIAL_REVIEWS),
  );
  const [govtRequests, setGovtRequests] = useState<GovtAdminRequest[]>(() =>
    loadFromStorage(STORAGE_GOVT, INITIAL_GOVT_REQUESTS),
  );

  // Modals & Drawers
  const [drawerDestId, setDrawerDestId] = useState<string | null>(null);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(INITIAL_DESTINATIONS[0].id);
  const [contributeOpen, setContributeOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: 'login' | 'signup';
    targetRole: RoleCategory | null;
  }>({ open: false, mode: 'login', targetRole: null });
  const [verificationFlow, setVerificationFlow] = useState<VerificationFlowKind | null>(null);
  const [roleHubOpen, setRoleHubOpen] = useState(false);

  // Persist to localStorage (only non-sensitive prototype state; no raw Aadhaar/passport/biometrics)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DESTS, JSON.stringify(destinations));
    } catch { /* ignore */ }
  }, [destinations]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ALERTS, JSON.stringify(alerts));
    } catch { /* ignore */ }
  }, [alerts]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progress));
    } catch { /* ignore */ }
  }, [progress]);
  useEffect(() => {
    try {
      if (currentUser) window.localStorage.setItem(STORAGE_USER, JSON.stringify(currentUser));
      else window.localStorage.removeItem(STORAGE_USER);
    } catch { /* ignore */ }
  }, [currentUser]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SUBS, JSON.stringify(submissions));
    } catch { /* ignore */ }
  }, [submissions]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_REVIEWS, JSON.stringify(reviews));
    } catch { /* ignore */ }
  }, [reviews]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_GOVT, JSON.stringify(govtRequests));
    } catch { /* ignore */ }
  }, [govtRequests]);

  const activeDrawerDestination = destinations.find((d) => d.id === drawerDestId) ?? null;

  const navigateScreen = (next: AppScreen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Distinct entry flows for the 5 user categories
  const handleSelectCategory = (category: RoleCategory) => {
    // Travellers / Visitors can always browse freely without login
    if (category === 'traveller') {
      if (currentUser) {
        setActiveRole('traveller');
        navigateScreen('dashboard');
      } else {
        navigateScreen('explore');
      }
      return;
    }

    // Protected Admin entry
    if (category === 'admin') {
      if (
        currentUser &&
        (currentUser.roles.admin === 'super_admin' || currentUser.roles.admin === 'govt_admin')
      ) {
        setActiveRole('admin');
        navigateScreen('dashboard');
      } else {
        setAuthModal({ open: true, mode: 'login', targetRole: 'admin' });
      }
      return;
    }

    // Authenticated user switching into a role
    if (currentUser) {
      if (category === 'student' && currentUser.roles.student === 'none') {
        setCurrentUser({
          ...currentUser,
          roles: { ...currentUser.roles, student: 'basic' },
        });
      }
      setActiveRole(category);
      navigateScreen('dashboard');
      return;
    }

    // Guest clicking Student / Contributor / Reviewer opens tailored auth entry
    setAuthModal({ open: true, mode: 'signup', targetRole: category });
  };

  const handleAuthenticated = (account: UserAccount, targetRole: RoleCategory | null) => {
    let resolvedAccount = account;
    if (targetRole === 'student' && account.roles.student === 'none') {
      resolvedAccount = { ...account, roles: { ...account.roles, student: 'basic' } };
    }
    setCurrentUser(resolvedAccount);

    if (targetRole === 'admin') {
      if (
        resolvedAccount.roles.admin === 'super_admin' ||
        resolvedAccount.roles.admin === 'govt_admin'
      ) {
        setActiveRole('admin');
        navigateScreen('dashboard');
      } else {
        setActiveRole('traveller');
        navigateScreen('dashboard');
      }
      return;
    }

    const desiredRole: RoleCategory =
      targetRole ??
      (resolvedAccount.roles.admin === 'super_admin' ||
      resolvedAccount.roles.admin === 'govt_admin'
        ? 'admin'
        : resolvedAccount.roles.contributor
          ? 'contributor'
          : resolvedAccount.roles.student !== 'none'
            ? 'student'
            : 'traveller');

    setActiveRole(desiredRole);
    navigateScreen('dashboard');
  };

  const handleApplyVerification = (
    updater: (user: UserAccount) => UserAccount,
    nextRole?: 'student' | 'traveller' | 'contributor' | 'reviewer',
  ) => {
    setCurrentUser((prev) => (prev ? updater(prev) : prev));
    if (nextRole) {
      setActiveRole(nextRole);
      navigateScreen('dashboard');
    }
  };

  const handleRequestGovtAdmin = (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => {
    const req: GovtAdminRequest = {
      id: `gov-req-${Date.now()}`,
      userId: currentUser?.id ?? `applicant-${Date.now()}`,
      applicantName: details.name,
      officialEmail: details.officialEmail,
      department: details.department,
      designation: details.designation,
      jurisdiction: details.jurisdiction,
      status: 'Pending Approval',
      requestedAt: 'Just now',
    };
    setGovtRequests((prev) => [req, ...prev]);
    if (currentUser && currentUser.roles.admin === 'none') {
      setCurrentUser({
        ...currentUser,
        roles: { ...currentUser.roles, admin: 'govt_pending' },
      });
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveRole('traveller');
    navigateScreen('home');
  };

  // Existing destination, safety, and learning actions (preserved 100%)
  const handleToggleBookmark = (id: string) => {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(id);
      return {
        ...prev,
        bookmarks: exists ? prev.bookmarks.filter((b) => b !== id) : [...prev.bookmarks, id],
        xp: exists ? prev.xp : prev.xp + 5,
      };
    });
  };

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
    setDestinations((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              fieldNotes: [
                { id: `fn-${Date.now()}`, author, date: 'Just added', text, helpful: 1 },
                ...d.fieldNotes,
              ],
            }
          : d,
      ),
    );
    setProgress((prev) => ({ ...prev, xp: prev.xp + 15 }));
  };

  const handleQuickContribute = (destination: Destination) => {
    // Queue into submissions pipeline so moderation workflow stays consistent
    const submission: DestinationSubmission = {
      id: `sub-${Date.now()}`,
      name: destination.name,
      state: destination.state,
      region: destination.region,
      category: destination.category,
      era: destination.era,
      description: destination.summary,
      historicalContext: destination.narrative,
      lat: destination.coordinates.lat,
      lon: destination.coordinates.lon,
      bestSeason: destination.bestSeason,
      nearestTransit: destination.nearestTransit,
      photoLabel: 'Community submission metadata',
      photoCount: 1,
      references: 'Community contributor field notes',
      safetyNotes: destination.safety.advisories[0] ?? 'Visit during daylight hours.',
      submittedById: currentUser?.id ?? 'guest',
      submittedByName: destination.contributor,
      submittedAt: 'Just now',
      status: 'Pending Review',
    };
    setSubmissions((prev) => [submission, ...prev]);
    setProgress((prev) => ({
      ...prev,
      contributionsCount: prev.contributionsCount + 1,
      xp: prev.xp + 60,
    }));
  };

  const handleSubmitDestination = (submission: DestinationSubmission) => {
    setSubmissions((prev) => [submission, ...prev]);
    setProgress((prev) => ({
      ...prev,
      contributionsCount: prev.contributionsCount + 1,
      xp: prev.xp + 60,
    }));
  };

  const handleModerateSubmission = (id: string, status: SubmissionStatus, note?: string) => {
    const target = submissions.find((s) => s.id === id);
    if (!target) return;

    let publishedId = target.publishedDestinationId;

    // Approving a submission publishes it directly into the live public Explore & India Atlas catalog
    if (status === 'Approved' && !publishedId) {
      publishedId = `pub-${target.id}`;
      const publishedDest: Destination = {
        id: publishedId,
        name: target.name,
        state: target.state,
        region: target.region,
        category: target.category,
        era: target.era,
        coordinates: { lat: target.lat, lon: target.lon },
        elevation: 'Verified locally',
        bestSeason: target.bestSeason,
        nearestTransit: target.nearestTransit,
        summary: target.description,
        narrative: target.historicalContext || target.description,
        highlights: [
          `Verified source: ${target.references}`,
          `Original photographs archived: ${target.photoCount}`,
        ],
        etiquette: [
          'Respect local residents, heritage structures, and natural ecosystems.',
          'Follow daylight visitation advisories and carry out all waste.',
        ],
        svgMotif:
          target.category === 'Natural Wonders'
            ? 'forest'
            : target.category === 'Sacred & Coastal'
              ? 'river'
              : 'caves',
        imageCaption: `Approved Community Plate — ${target.name}, ${target.state}.`,
        verifications: 1,
        contributor: target.submittedByName,
        isCommunityAdded: true,
        safety: {
          overall: 82,
          tier: 'High',
          daylight: 88,
          soloComfort: 78,
          connectivity: 72,
          medicalAccess: 70,
          terrain: 'Moderate',
          advisories: [target.safetyNotes],
          nearestHospital: `District Health Centre, ${target.state}`,
          emergencyContact: '112 / National Tourist Helpline: 1363',
        },
        fieldNotes: [
          {
            id: `fn-${Date.now()}`,
            author: target.submittedByName,
            date: 'Approved & Published',
            text: target.safetyNotes,
            helpful: 1,
          },
        ],
      };
      setDestinations((prev) => [publishedDest, ...prev]);
    }

    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status,
              moderatorNote: note ?? s.moderatorNote,
              moderatedBy: currentUser?.name ?? 'Admin',
              publishedDestinationId: publishedId,
            }
          : s,
      ),
    );
  };

  const handleSubmitReview = (review: ReviewSubmission) => {
    setReviews((prev) => [review, ...prev]);
    setProgress((prev) => ({ ...prev, xp: prev.xp + 20 }));
  };

  const handleModerateReview = (id: string, status: SubmissionStatus) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const handleAddAlert = (alert: SafetyAlert) => {
    setAlerts((prev) => [alert, ...prev]);
    setProgress((prev) => ({ ...prev, xp: prev.xp + 20 }));
  };

  const handleDeleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleUpdateGovtRequest = (id: string, status: GovtAdminRequest['status']) => {
    setGovtRequests((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, status, reviewedBy: currentUser?.name ?? 'Super Admin', reviewedAt: 'Today' }
          : g,
      ),
    );
  };

  const handleAnswerQuestion = (questionId: string, isCorrect: boolean, xpValue: number) => {
    setProgress((prev) => {
      const alreadyDone = prev.completedQuizIds.includes(questionId);
      if (isCorrect && !alreadyDone) {
        return {
          ...prev,
          xp: prev.xp + xpValue,
          streak: prev.streak + 1,
          completedQuizIds: [...prev.completedQuizIds, questionId],
        };
      }
      return { ...prev, streak: isCorrect ? prev.streak : 0 };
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

  const handleRunSafetyCheck = () => {
    setProgress((prev) => ({
      ...prev,
      safetyChecksRun: prev.safetyChecksRun + 1,
      xp: prev.xp + 20,
    }));
  };

  const navItems: { id: Exclude<AppScreen, 'home' | 'dashboard'>; label: string }[] = [
    { id: 'explore', label: 'Explore' },
    { id: 'map', label: 'Map' },
    { id: 'safety', label: 'Safety' },
    { id: 'learn', label: 'Learn' },
  ];

  const isAuthorizedAdmin =
    currentUser &&
    (currentUser.roles.admin === 'super_admin' || currentUser.roles.admin === 'govt_admin');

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
            if (role === 'admin' && !isAuthorizedAdmin) {
              setAuthModal({ open: true, mode: 'login', targetRole: 'admin' });
              return;
            }
            setActiveRole(role);
          }}
          onOpenRoleHub={() => setRoleHubOpen(true)}
          onLogout={handleLogout}
        />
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
            {activeRole === 'student' && (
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
                            ? 'Verified Visitor Badge Active'
                            : 'General Visitor'}
                        </span>
                      </div>
                      <h2 className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
                        {currentUser.roles.traveller === 'verified'
                          ? 'Ready for verified reviews and field discovery'
                          : 'Explore freely—verify identity when ready to submit verified reviews'}
                      </h2>
                      <p className="mt-1 text-sm text-[#57534E]">
                        {progress.bookmarks.length} saved bookmark
                        {progress.bookmarks.length === 1 ? '' : 's'} · Access full destination
                        maps, safety advisories, and community reviews below.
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
                        Ref: {currentUser.verifications.identityRef ?? 'SIM-VERIFIED'}
                      </div>
                    )}
                  </div>
                </section>
                <ExploreView
                  destinations={destinations}
                  bookmarks={progress.bookmarks}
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
                submissions={submissions}
                onStartVerification={setVerificationFlow}
                onSubmitDestination={handleSubmitDestination}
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

            {activeRole === 'admin' && isAuthorizedAdmin && (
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
          </div>
          <p>
            Prototype mode: verification flows are simulated in the browser. No raw Aadhaar,
            passport, or biometric data is stored.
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
        onClose={() => setContributeOpen(false)}
        onSubmit={handleQuickContribute}
      />

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        targetRole={authModal.targetRole}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onAuthenticated={handleAuthenticated}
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
          setActiveRole(role);
          navigateScreen('dashboard');
        }}
        onStartVerification={setVerificationFlow}
        onActivateBasicStudent={() => {
          if (!currentUser) return;
          setCurrentUser({
            ...currentUser,
            roles: { ...currentUser.roles, student: 'basic' },
          });
          setActiveRole('student');
          navigateScreen('dashboard');
        }}
        onActivateBasicReviewer={() => {
          if (!currentUser) return;
          setCurrentUser({
            ...currentUser,
            roles: { ...currentUser.roles, reviewer: 'basic' },
          });
          setActiveRole('reviewer');
          navigateScreen('dashboard');
        }}
      />
    </div>
  );
}

export default App;
