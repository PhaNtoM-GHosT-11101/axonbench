import { Calendar, Flame, Layers, Trophy, User as UserIcon, Volume2, VolumeX, Zap } from 'lucide-react';
import type { UserRecord } from '../types/api';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  user: UserRecord | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAuth: () => void;
  activeUsers: number;
}

export function Navbar({
  currentPath,
  onNavigate,
  user,
  muted,
  onToggleMute,
  onOpenAuth,
  activeUsers,
}: NavbarProps) {
  const navItems = [
    { path: '/', label: 'Arcade', icon: Zap },
    { path: '/daily', label: 'Daily', icon: Calendar },
    { path: '/combine', label: 'Brain Sprint', icon: Layers },
    { path: '/leaderboard', label: 'Rankings', icon: Trophy },
    { path: '/profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#08090E]/85 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 via-emerald-400 to-violet-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
            <Flame className="w-4 h-4 text-zinc-950 fill-zinc-950" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight text-white">
            Axon<span className="text-cyan-300">Bench</span>
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-1">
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
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-white/[0.09] text-white border border-white/[0.12]'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-300' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-zinc-400 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.06]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {activeUsers} live
          </span>

          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:text-white transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>

          {user && (
            <button
              onClick={() => (user.is_guest ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium transition cursor-pointer"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 82%, 62%)` }}
              />
              <span className="text-zinc-100 max-w-[100px] truncate">{user.display_name}</span>
              {user.is_guest && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                  Save
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile bar */}
      <div className="md:hidden flex items-center justify-around border-t border-white/[0.05] py-1.5 px-2 bg-[#08090E]">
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
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                active ? 'text-cyan-300' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
