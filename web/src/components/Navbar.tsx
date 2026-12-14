import { Calendar, Cpu, Trophy, User as UserIcon, Volume2, VolumeX, Zap } from 'lucide-react';
import type { UserRecord } from '../types/api';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  user: UserRecord | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAuth: () => void;
}

export function Navbar({
  currentPath,
  onNavigate,
  user,
  muted,
  onToggleMute,
  onOpenAuth,
}: NavbarProps) {
  const navItems = [
    { path: '/', label: 'Arena', icon: Cpu },
    { path: '/daily', label: 'Daily Gauntlet', icon: Calendar },
    { path: '/leaderboard', label: 'Leaderboards', icon: Trophy },
    { path: '/profile', label: 'Neuro Profile', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07090F]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 p-[1px] shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-400/40 transition-shadow">
            <div className="w-full h-full rounded-[11px] bg-[#0A0F1A] flex items-center justify-center">
              <Zap className="w-5 h-5 text-cyan-300" />
            </div>
          </div>
          <div className="text-left">
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Axon<span className="text-cyan-400">Bench</span>
            </span>
            <span className="hidden sm:block text-[10px] uppercase tracking-[0.18em] text-slate-400 -mt-1">
              Cognitive Telemetry
            </span>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/[0.06]">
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
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
            className="p-2 rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-300 hover:text-white hover:bg-white/[0.07] transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>

          {user && (
            <button
              onClick={() => (user.is_guest ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-sm transition cursor-pointer"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 82%, 62%)` }}
              />
              <span className="font-medium text-slate-100 max-w-[115px] truncate">
                {user.display_name}
              </span>
              {user.is_guest && (
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  Claim
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Bottom-strip nav */}
      <div className="md:hidden flex items-center justify-around border-t border-white/[0.06] py-1.5 px-2 bg-[#07090F]">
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
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                active ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
