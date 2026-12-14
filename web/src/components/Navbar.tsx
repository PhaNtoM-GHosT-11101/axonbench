import { Archive, Calendar, Flame, Layers, Trophy, User as UserIcon, Volume2, VolumeX, Zap } from 'lucide-react';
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
    { path: '/', label: 'Arcade', icon: Zap },
    { path: '/daily', label: challengeNumber ? `Daily #${challengeNumber}` : 'Daily', icon: Calendar },
    { path: '/combine', label: 'Brain Sprint', icon: Layers },
    { path: '/archive', label: 'Archive', icon: Archive },
    { path: '/leaderboard', label: 'Rankings', icon: Trophy },
    { path: '/profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-white/[0.08] bg-[#090814]/88 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF3B9A] via-[#8A5CFF] to-[#00E5FF] flex items-center justify-center shadow-[0_4px_18px_rgba(255,59,154,0.35)] group-hover:scale-105 transition-transform">
            <Flame className="w-5 h-5 text-white fill-white" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight text-white">
            Axon<span className="bg-gradient-to-r from-[#00E5FF] to-[#18FFB2] bg-clip-text text-transparent">Bench</span>
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-1 bg-white/[0.04] p-1 rounded-2xl border border-white/[0.1]">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/' || currentPath.startsWith('/play/')
                : currentPath.startsWith(item.path);
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                onClick={() => onNavigate(item.path)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#00E5FF] to-[#18FFB2] text-zinc-950 shadow-sm'
                    : 'text-zinc-300 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-xl border border-white/[0.14] bg-white/[0.05] text-zinc-300 hover:text-white hover:bg-white/[0.1] transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#00E5FF]" />}
          </button>

          {user && (
            <button
              onClick={() => (user.is_guest ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.15] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-bold transition cursor-pointer"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 90%, 60%)` }}
              />
              <span className="text-white max-w-[95px] truncate">{user.display_name}</span>
              {user.is_guest && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#FF3B9A] to-[#FFB800] text-zinc-950 font-extrabold">
                  SAVE
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile bar */}
      <div className="md:hidden flex items-center justify-around border-t border-white/[0.08] py-1.5 px-2">
        {navItems.map((item) => {
          const active =
            item.path === '/'
              ? currentPath === '/' || currentPath.startsWith('/play/')
              : currentPath.startsWith(item.path);
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className={`flex flex-col items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold ${
                active ? 'text-[#00E5FF]' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
