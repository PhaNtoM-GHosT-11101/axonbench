import { Calendar, Flame, Layers, Archive, Trophy, User as UserIcon, Volume2, VolumeX, Zap } from 'lucide-react';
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
    { path: '/', label: 'Benchmarks', icon: Zap },
    { path: '/daily', label: challengeNumber ? `Daily #${challengeNumber}` : 'Daily', icon: Calendar },
    { path: '/archive', label: 'Archive', icon: Archive },
    { path: '/combine', label: 'Combine', icon: Layers },
    { path: '/leaderboard', label: 'Rankings', icon: Trophy },
    { path: '/profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#07090F]/85 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#28DCFF] to-[#34F5C5] flex items-center justify-center shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform">
            <Flame className="w-4 h-4 text-zinc-950 fill-zinc-950" />
          </div>
          <span className="font-display font-extrabold text-base tracking-tight text-white">
            Axon<span className="text-[#28DCFF]">Bench</span>
          </span>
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
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-white/[0.11] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#28DCFF]' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#28DCFF]" />}
          </button>

          {user && (
            <button
              onClick={() => (user.is_guest ? onOpenAuth() : onNavigate('/profile'))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold transition cursor-pointer"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: `hsl(${user.avatar_hue}, 82%, 62%)` }}
              />
              <span className="text-zinc-100 max-w-[95px] truncate">{user.display_name}</span>
              {user.is_guest && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#28DCFF]/15 text-[#28DCFF]">
                  Save
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="md:hidden flex items-center justify-around border-t border-white/[0.06] py-1.5 px-2">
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
              className={`flex flex-col items-center gap-0.5 px-2 py-0.5 text-[10px] font-medium ${
                active ? 'text-[#28DCFF]' : 'text-zinc-500'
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
