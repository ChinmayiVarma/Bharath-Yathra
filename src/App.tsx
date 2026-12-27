import { useEffect, useState } from 'react';
import type { ActiveView, Destination, ExplorerProgress, SafetyAlert } from './types';
import { INITIAL_DESTINATIONS, INITIAL_SAFETY_ALERTS } from './data/destinations';
import { ExploreView } from './components/ExploreView';
import { AtlasMapView } from './components/AtlasMapView';
import { SafetyView } from './components/SafetyView';
import { LearnView } from './components/LearnView';
import { DestinationDrawer } from './components/DestinationDrawer';
import { ContributeModal } from './components/ContributeModal';

const STORAGE_DESTS = 'bharath_yathra_destinations_v1';
const STORAGE_ALERTS = 'bharath_yathra_alerts_v1';
const STORAGE_PROGRESS = 'bharath_yathra_progress_v1';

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
  const [activeView, setActiveView] = useState<ActiveView>('explore');
  const [destinations, setDestinations] = useState<Destination[]>(() => {
    const saved = loadFromStorage<Destination[] | null>(STORAGE_DESTS, null);
    if (!saved || saved.length === 0) return INITIAL_DESTINATIONS;
    // Reattach bundled images for initial destinations in case localStorage predates asset hashes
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

  const [drawerDestId, setDrawerDestId] = useState<string | null>(null);
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(INITIAL_DESTINATIONS[0].id);
  const [contributeOpen, setContributeOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DESTS, JSON.stringify(destinations));
    } catch {
      // Ignore storage quota errors
    }
  }, [destinations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ALERTS, JSON.stringify(alerts));
    } catch {
      // Ignore storage quota errors
    }
  }, [alerts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  const activeDrawerDestination = destinations.find((d) => d.id === drawerDestId) ?? null;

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

  const handleVerify = (id: string) => {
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
                {
                  id: `fn-${Date.now()}`,
                  author,
                  date: 'Just added',
                  text,
                  helpful: 1,
                },
                ...d.fieldNotes,
              ],
            }
          : d,
      ),
    );
    setProgress((prev) => ({ ...prev, xp: prev.xp + 15 }));
  };

  const handleContribute = (destination: Destination) => {
    setDestinations((prev) => [destination, ...prev]);
    setProgress((prev) => ({
      ...prev,
      contributionsCount: prev.contributionsCount + 1,
      xp: prev.xp + 60,
    }));
    setMapSelectedId(destination.id);
    setActiveView('explore');
  };

  const handleAddAlert = (alert: SafetyAlert) => {
    setAlerts((prev) => [alert, ...prev]);
    setProgress((prev) => ({ ...prev, xp: prev.xp + 20 }));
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
      return {
        ...prev,
        streak: isCorrect ? prev.streak : 0,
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

  const handleRunSafetyCheck = () => {
    setProgress((prev) => ({
      ...prev,
      safetyChecksRun: prev.safetyChecksRun + 1,
      xp: prev.xp + 20,
    }));
  };

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'explore', label: 'Explore' },
    { id: 'map', label: 'Map' },
    { id: 'safety', label: 'Safety' },
    { id: 'learn', label: 'Learn' },
  ];

  const handleSwitchView = (view: ActiveView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E6E0D5] bg-[#FAF8F4]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6 sm:px-8">
          <button
            type="button"
            onClick={() => handleSwitchView('explore')}
            className="font-serif text-xl font-medium tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Bharath-Yathra
          </button>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchView(item.id)}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeView === item.id
                    ? 'border-[#1E3A5F] text-[#1C1917]'
                    : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setContributeOpen(true)}
            className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0 sm:text-sm"
          >
            Contribute Place
          </button>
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
              onClick={() => handleSwitchView(item.id)}
              className={`border-b-2 px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                activeView === item.id
                  ? 'border-[#1E3A5F] text-[#1C1917]'
                  : 'border-transparent text-[#57534E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1">
        {activeView === 'explore' && (
          <ExploreView
            destinations={destinations}
            bookmarks={progress.bookmarks}
            onSelectDestination={setDrawerDestId}
            onToggleBookmark={handleToggleBookmark}
            onOpenMap={() => handleSwitchView('map')}
            onOpenLearn={() => handleSwitchView('learn')}
          />
        )}
        {activeView === 'map' && (
          <AtlasMapView
            destinations={destinations}
            selectedId={mapSelectedId}
            onSelectPin={setMapSelectedId}
            onOpenDrawer={setDrawerDestId}
          />
        )}
        {activeView === 'safety' && (
          <SafetyView
            destinations={destinations}
            alerts={alerts}
            onAddAlert={handleAddAlert}
            onRunSafetyCheck={handleRunSafetyCheck}
            onOpenDestination={setDrawerDestId}
          />
        )}
        {activeView === 'learn' && (
          <LearnView
            progress={progress}
            onAnswerQuestion={handleAnswerQuestion}
            onReviewFlashcard={handleReviewFlashcard}
          />
        )}
      </main>

      <footer className="border-t border-[#E6E0D5] bg-[#F2EFE9]/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-8 text-xs text-[#57534E] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="font-serif text-sm text-[#1C1917]">Bharath-Yathra</p>
          <p>
            Community-driven heritage discovery · Contributions and learning progress are saved
            locally in your browser.
          </p>
        </div>
      </footer>

      <DestinationDrawer
        destination={activeDrawerDestination}
        onClose={() => setDrawerDestId(null)}
        isBookmarked={activeDrawerDestination ? progress.bookmarks.includes(activeDrawerDestination.id) : false}
        onToggleBookmark={handleToggleBookmark}
        isVerified={activeDrawerDestination ? progress.verifiedIds.includes(activeDrawerDestination.id) : false}
        onVerify={handleVerify}
        onAddFieldNote={handleAddFieldNote}
        onViewOnMap={(id) => {
          setDrawerDestId(null);
          setMapSelectedId(id);
          handleSwitchView('map');
        }}
      />

      <ContributeModal
        isOpen={contributeOpen}
        onClose={() => setContributeOpen(false)}
        onSubmit={handleContribute}
      />
    </div>
  );
}

export default App;
