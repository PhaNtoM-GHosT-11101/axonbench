import { Search, Volume2, VolumeX } from 'lucide-react';
import type { UserRecord } from '../types/api';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  user: UserRecord | null;
  challengeNumber?: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAuth: () => void;
  onOpenSearch: () => void;
}

export function Navbar({
  currentPath,
  onNavigate,
  user,
  challengeNumber,
  muted,
  onToggleMute,
  onOpenAuth,
  onOpenSearch,
}: NavbarProps) {
  const navItems = [
    { path: '/', label: 'ARCADE' },
    { path: '/daily', label: challengeNumber ? `DAILY #${challengeNumber}` : 'DAILY' },
    { path: '/combine', label: 'SPRINT' },
    { path: '/archive', label: 'ARCHIVE' },
    { path: '/leaderboard', label: 'RANKS' },
    { path: '/profile', label: 'YOU' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#FFF6E5]/20 bg-[#0E0D0B]/95 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-1 sm:gap-2.5 cursor-pointer group shrink-0"
        >
          {/* Bespoke Mascot Stamp */}
          <svg
            width="24"
            height="24"
            viewBox="0 0 36 36"
            className="w-6 h-6 sm:w-9 sm:h-9 group-hover:-rotate-12 transition-transform duration-200 shrink-0"
          >
            <rect x="2" y="2" width="32" height="32" rx="8" fill="#D9FF00" stroke="#0E0D0B" strokeWidth="2.5" />
            <circle cx="13" cy="14" r="2.4" fill="#0E0D0B" />
            <circle cx="23" cy="14" r="2.4" fill="#0E0D0B" />
            <path d="M11 21 Q18 27 25 21" stroke="#0E0D0B" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </svg>
          <span className="font-display font-extrabold text-[10px] sm:text-base tracking-tight text-[#FFF6E5] whitespace-nowrap flex items-center gap-1">
            <span>
              HUMAN <span className="text-[#D9FF00]">BENCHMARK</span>
            </span>
            <span className="px-1 py-0.5 rounded bg-[#FF4D2E] text-[#FFF6E5] text-[8px] sm:text-[10px] font-mono-tabular leading-none border border-[#0E0D0B]">
              v2
            </span>
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/' || currentPath.startsWith('/play/')
                : currentPath.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => onNavigate(item.path)}
                className={`px-2.5 py-1.5 rounded-lg font-mono-tabular text-xs font-extrabold tracking-wide border-2 whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[3px_3px_0px_#FF4D2E] -translate-y-0.5'
                    : 'bg-transparent text-[#FFF6E5]/80 border-transparent hover:border-[#FFF6E5]/40 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenSearch}
            title="Search tests & pages (/)"
            aria-label="Search tests"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border-2 border-[#FFF6E5]/35 bg-[#1B1915] hover:border-[#D9FF00] text-[#FFF6E5] flex items-center gap-1.5 text-xs font-mono-tabular font-bold cursor-pointer transition shrink-0"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D9FF00]" />
            <span className="hidden xl:inline">SEARCH</span>
          </button>

          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute synth audio' : 'Mute synth audio'}
            className="p-1.5 sm:p-2 rounded-lg border-2 border-[#FFF6E5]/40 bg-[#1B1915] text-[#FFF6E5] hover:border-[#D9FF00] hover:text-[#D9FF00] transition cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D9FF00]" />}
          </button>

          {user && (
            <button
              onClick={() => (user.age === null ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-1 sm:gap-2 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border-2 border-[#FFF6E5]/50 bg-[#1B1915] hover:border-[#FF73E6] text-[10px] sm:text-xs font-mono-tabular font-bold transition cursor-pointer min-w-0"
            >
              <span
                className="hidden sm:inline-block w-2.5 h-2.5 rounded-full border border-black shrink-0"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 95%, 62%)` }}
              />
              <span
                className={`text-[#FFF6E5] truncate ${
                  user.age === null ? 'hidden sm:inline sm:max-w-[78px]' : 'max-w-[44px] sm:max-w-[96px]'
                }`}
              >
                {user.display_name}
              </span>
              {user.age !== null ? (
                <span className="px-1 sm:px-1.5 py-0.5 rounded bg-[#D9FF00] text-[#0E0D0B] text-[9px] sm:text-[10px] font-extrabold shrink-0">
                  {user.age}y
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-[#FF73E6] text-[#0E0D0B] text-[9px] sm:text-[10px] font-extrabold shrink-0 whitespace-nowrap">
                  <span className="hidden sm:inline">SIGN IN</span>
                  <span className="sm:hidden">JOIN</span>
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile */}
      <div className="md:hidden flex items-center justify-around border-t border-white/10 py-1.5 px-2">
        {navItems.map((item) => {
          const active =
            item.path === '/'
              ? currentPath === '/' || currentPath.startsWith('/play/')
              : currentPath.startsWith(item.path);
          return (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className={`font-mono-tabular text-[10px] font-bold px-2 py-0.5 rounded ${
                active ? 'bg-[#D9FF00] text-[#0E0D0B]' : 'text-zinc-400'
              }`}
            >
              {item.label.split(' ')[0]}
            </button>
          );
        })}
      </div>
    </header>
  );
}
