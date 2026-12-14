import { Volume2, VolumeX } from 'lucide-react';
import type { UserRecord } from '../types/api';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  user: UserRecord | null;
  challengeNumber?: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAuth: () => void;
}

export function Navbar({
  currentPath,
  onNavigate,
  user,
  challengeNumber,
  muted,
  onToggleMute,
  onOpenAuth,
}: NavbarProps) {
  const navItems = [
    { path: '/', label: 'Home' },
    { path: '/daily', label: 'Daily' },
    { path: '/archive', label: 'Archive' },
    { path: '/combine', label: 'Combine' },
    { path: '/leaderboard', label: 'Rankings' },
    { path: '/profile', label: 'Profile' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0C0F14]/92 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <span className="font-mono-tabular font-bold tracking-[0.28em] text-xs sm:text-sm text-white group-hover:text-[#28DCFF] transition-colors">
            AXONBENCH
          </span>
          {challengeNumber !== undefined && (
            <span className="font-mono-tabular text-xs text-zinc-500">#{challengeNumber}</span>
          )}
        </button>

        <nav className="hidden md:flex items-center gap-5">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/' || currentPath.startsWith('/play/')
                : currentPath.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => onNavigate(item.path)}
                className={`text-xs font-mono-tabular tracking-wide transition-colors cursor-pointer py-1 border-b ${
                  active
                    ? 'text-[#28DCFF] border-[#28DCFF]'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 text-zinc-400 hover:text-white transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#28DCFF]" />}
          </button>

          {user && (
            <button
              onClick={() => (user.is_guest ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-2 px-2.5 py-1 rounded-[3px] border border-white/[0.15] hover:border-white/35 text-xs font-mono-tabular transition cursor-pointer"
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 82%, 62%)` }}
              />
              <span className="text-zinc-200 max-w-[95px] truncate">{user.display_name}</span>
              {user.is_guest && <span className="text-[#28DCFF] font-semibold">Save</span>}
            </button>
          )}
        </div>
      </div>

      {/* Mobile clean row */}
      <div className="md:hidden flex items-center justify-around border-t border-white/[0.06] py-1.5 px-2">
        {navItems.map((item) => {
          const active =
            item.path === '/'
              ? currentPath === '/' || currentPath.startsWith('/play/')
              : currentPath.startsWith(item.path);
          return (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className={`text-[11px] font-mono-tabular px-2 py-0.5 ${
                active ? 'text-[#28DCFF] font-bold' : 'text-zinc-500'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
