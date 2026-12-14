import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { Navbar } from './components/Navbar';
import { ensureGuestSession, fetchDaily, fetchGames, fetchProfile } from './lib/api';
import { soundEngine } from './lib/audio';
import { ArchivePage } from './pages/ArchivePage';
import { CombinePage } from './pages/CombinePage';
import { DailyPage } from './pages/DailyPage';
import { GameArenaPage } from './pages/GameArenaPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import type {
  DailyFetchResponse,
  GameCatalogItem,
  NeuroProfile,
  UserRecord,
} from './types/api';

function currentFullLocation(): string {
  return `${window.location.pathname || '/'}${window.location.search || ''}`;
}

export function App() {
  const [locationStr, setLocationStr] = useState<string>(() => currentFullLocation());
  const [user, setUser] = useState<UserRecord | null>(null);
  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [booting, setBooting] = useState(true);
  const [daily, setDaily] = useState<DailyFetchResponse | null>(null);
  const [neuroProfile, setNeuroProfile] = useState<NeuroProfile | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [authOpen, setAuthOpen] = useState(false);
  const [profileRefreshTick, setProfileRefreshTick] = useState(0);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== currentFullLocation()) {
      window.history.pushState({}, '', nextPath);
    }
    setLocationStr(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setLocationStr(currentFullLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadAppData = useCallback(async () => {
    try {
      const [gList, dResp] = await Promise.all([fetchGames(), fetchDaily()]);
      setGames(gList);
      setDaily(dResp);
    } catch {
      // handled gracefully
    } finally {
      setBooting(false);
    }
    try {
      const prof = await fetchProfile();
      setNeuroProfile(prof.neuro_profile);
    } catch {
      // guest with no runs yet
    }
  }, []);

  useEffect(() => {
    void ensureGuestSession()
      .then((res) => setUser(res.user))
      .finally(() => void loadAppData());
  }, [loadAppData]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const refreshAfterRun = async () => {
    setProfileRefreshTick((t) => t + 1);
    await loadAppData();
  };

  const [pathname, searchPart] = locationStr.split('?');
  const searchParams = new URLSearchParams(searchPart || '');
  const requestedDay = searchParams.get('day');
  const activeGameSlug = pathname.startsWith('/play/') ? pathname.slice('/play/'.length) : null;
  const activeGame = activeGameSlug ? games.find((g) => g.slug === activeGameSlug) : null;

  return (
    <div className="min-h-screen flex flex-col axon-bg">
      <Navbar
        currentPath={pathname}
        onNavigate={navigate}
        user={user}
        challengeNumber={daily?.challenge.challenge_number}
        muted={muted}
        onToggleMute={toggleMute}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {booting && games.length === 0 ? (
          <div className="max-w-lg mx-auto py-24 text-center font-mono-tabular text-xs font-bold text-[#D9FF00]">
            Initializing...
          </div>
        ) : pathname === '/daily' ? (
          <DailyPage
            requestedDay={requestedDay}
            todayDaily={daily}
            onRefreshDaily={refreshAfterRun}
            onNavigate={navigate}
          />
        ) : pathname === '/archive' ? (
          <ArchivePage todayUtc={daily?.challenge.day_utc} onNavigate={navigate} />
        ) : pathname === '/combine' ? (
          <CombinePage games={games} onRunRecorded={refreshAfterRun} onNavigate={navigate} />
        ) : pathname === '/leaderboard' ? (
          <LeaderboardPage games={games} />
        ) : pathname === '/profile' ? (
          <ProfilePage
            games={games}
            onNavigate={navigate}
            onOpenAuth={() => setAuthOpen(true)}
            refreshTick={profileRefreshTick}
          />
        ) : activeGame ? (
          <GameArenaPage
            game={activeGame}
            allGames={games}
            onNavigate={navigate}
            onRunRecorded={refreshAfterRun}
          />
        ) : (
          <HomePage
            games={games}
            daily={daily}
            profile={neuroProfile}
            onNavigate={navigate}
          />
        )}
      </main>

      <footer className="py-6 text-center text-[11px] font-mono-tabular text-[#FFF6E5]/45">
        AxonBench · Rust + SQLite WAL · MIT Open Source
      </footer>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(u) => {
          setUser(u);
          void refreshAfterRun();
        }}
      />
    </div>
  );
}
export default App;
