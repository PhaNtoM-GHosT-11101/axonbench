import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { Navbar } from './components/Navbar';
import { PulseTicker } from './components/PulseTicker';
import { ensureGuestSession, fetchDaily, fetchGames, fetchProfile } from './lib/api';
import { soundEngine } from './lib/audio';
import { DailyPage } from './pages/DailyPage';
import { GameArenaPage } from './pages/GameArenaPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import type {
  DailyFetchResponse,
  GameCatalogItem,
  NeuroProfile,
  PulseEvent,
  UserRecord,
} from './types/api';

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [user, setUser] = useState<UserRecord | null>(null);
  const [games, setGames] = useState<GameCatalogItem[]>([]);
  const [booting, setBooting] = useState(true);
  const [daily, setDaily] = useState<DailyFetchResponse | null>(null);
  const [neuroProfile, setNeuroProfile] = useState<NeuroProfile | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [authOpen, setAuthOpen] = useState(false);
  const [pulseEvents, setPulseEvents] = useState<PulseEvent[]>([]);
  const [activeUsers, setActiveUsers] = useState(1);
  const [totalRuns, setTotalRuns] = useState(0);
  const [profileRefreshTick, setProfileRefreshTick] = useState(0);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadAppData = useCallback(async () => {
    try {
      const [gList, dResp] = await Promise.all([fetchGames(), fetchDaily()]);
      setGames(gList);
      setDaily(dResp);
      setTotalRuns(gList.reduce((sum, item) => sum + item.global_runs, 0));
    } catch {
      // handled gracefully
    } finally {
      setBooting(false);
    }
    try {
      const prof = await fetchProfile();
      setNeuroProfile(prof.neuro_profile);
    } catch {
      // guest with zero runs or uninitialized
    }
  }, []);

  useEffect(() => {
    void ensureGuestSession()
      .then((res) => {
        setUser(res.user);
      })
      .finally(() => {
        void loadAppData();
      });
  }, [loadAppData]);

  // Live WebSocket Global Pulse connection
  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws/pulse`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'stats') {
            setActiveUsers(msg.active_users);
            setTotalRuns(msg.total_runs);
          } else if (msg.type === 'pulse') {
            setPulseEvents((prev) => [msg as PulseEvent, ...prev].slice(0, 10));
            setTotalRuns((n) => n + 1);
          }
        } catch {
          // ignore malformed packet
        }
      };
      ws.onclose = () => {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 3500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      ws?.close();
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const refreshAfterRun = async () => {
    setProfileRefreshTick((t) => t + 1);
    await loadAppData();
  };

  const activeGameSlug = path.startsWith('/play/') ? path.slice('/play/'.length) : null;
  const activeGame = activeGameSlug ? games.find((g) => g.slug === activeGameSlug) : null;

  return (
    <div className="min-h-screen flex flex-col bg-neural-grid">
      <Navbar
        currentPath={path}
        onNavigate={navigate}
        user={user}
        muted={muted}
        onToggleMute={toggleMute}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <PulseTicker events={pulseEvents} activeUsers={activeUsers} totalRuns={totalRuns} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {booting && games.length === 0 ? (
          <div className="glass-panel rounded-2xl p-12 text-center text-slate-400 text-sm">
            Initializing neural benchmark telemetry...
          </div>
        ) : path === '/daily' ? (
          <DailyPage daily={daily} onRefreshDaily={refreshAfterRun} />
        ) : path === '/leaderboard' ? (
          <LeaderboardPage games={games} />
        ) : path === '/profile' ? (
          <ProfilePage
            games={games}
            onNavigate={navigate}
            onOpenAuth={() => setAuthOpen(true)}
            refreshTick={profileRefreshTick}
          />
        ) : activeGame ? (
          <GameArenaPage
            game={activeGame}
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

      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-500">
        AxonBench • Rust Axum + SQLite WAL + React 19 Telemetry Engine • Open Source MIT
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
