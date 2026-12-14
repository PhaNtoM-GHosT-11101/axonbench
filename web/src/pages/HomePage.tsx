import { useState } from 'react';
import { ArrowRight, Calendar, Flame, Play, Sparkles, Trophy, Zap } from 'lucide-react';
import type { DailyFetchResponse, GameCatalogItem, NeuroProfile } from '../types/api';
import { formatRawMetric, rankColor } from '../lib/scoring';
import { getGameIcon, PILLAR_STYLES } from '../games/registry';

interface HomePageProps {
  games: GameCatalogItem[];
  daily: DailyFetchResponse | null;
  profile: NeuroProfile | null;
  onNavigate: (path: string) => void;
}

export function HomePage({ games, daily, profile, onNavigate }: HomePageProps) {
  const [filter, setFilter] = useState<'all' | 'cognitive' | 'perceptual'>('all');

  const filtered = games.filter((g) => (filter === 'all' ? true : g.category === filter));

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative rounded-3xl glass-panel p-6 sm:p-10 overflow-hidden">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-violet-500/15 blur-3xl pointer-events-none" />

        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-cyan-300 text-xs font-semibold tracking-wide">
              <Zap className="w-3.5 h-3.5" /> Rust-Powered Telemetry • 13 Scientific Disciplines
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight text-white leading-[1.1]">
              Measure the Speed of{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-300 bg-clip-text text-transparent">
                Thought &amp; Perception
              </span>
            </h1>

            <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
              Combines raw cognitive benchmarks (reflex, working memory, aim, typing) with daily psychophysical
              calibration (numerosity, trajectory, angle, tempo, proportion) on an ultra-low-latency native engine.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('/daily')}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm hover:opacity-95 transition flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                <Calendar className="w-4 h-4" />
                {daily?.completed ? 'View Daily Scorecard' : "Play Today's Daily Gauntlet"}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate('/play/reaction_time')}
                className="px-5 py-3 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white font-semibold text-sm transition flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 text-cyan-300" /> Quick Reflex Test
              </button>
            </div>
          </div>

          {/* Right side Daily / Neuro card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-black/45 border border-white/[0.09] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Daily Calibration #{daily?.challenge.challenge_number ?? '—'}
                </span>
                {daily && (
                  <span className="text-xs font-mono-tabular text-slate-400">
                    {daily.challenge.day_utc}
                  </span>
                )}
              </div>

              {daily?.completed ? (
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-3xl font-display font-bold font-mono-tabular text-white">
                      {daily.completed.total_score.toFixed(1)}
                      <span className="text-sm text-slate-400 font-normal"> / 100</span>
                    </div>
                    <div className="text-lg mt-1 tracking-wider">{daily.completed.emoji_grid}</div>
                  </div>
                  <div
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center font-display font-bold text-2xl ${rankColor(
                      daily.completed.rank_grade
                    )}`}
                  >
                    {daily.completed.rank_grade}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-lg font-display font-bold text-white">
                    5-Round Global Seed Active
                  </div>
                  <p className="text-xs text-slate-400">
                    Count • Track • Angle • Tempo • Split. Same global seed for every player today.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.07] text-xs">
                <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                  <Flame className="w-3.5 h-3.5" />
                  Streak: <span className="font-mono-tabular font-bold">{daily?.current_streak ?? 0}d</span>
                </span>
                <span className="text-slate-400 font-mono-tabular">
                  {daily?.participants_today ?? 0} completed today
                </span>
              </div>
            </div>

            {profile && (
              <div
                onClick={() => onNavigate('/profile')}
                className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] p-4 flex items-center justify-between cursor-pointer transition"
              >
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Your Neuro-Index</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-display font-bold font-mono-tabular text-cyan-300">
                      {profile.neuro_index}
                    </span>
                    <span className="text-xs font-semibold text-emerald-300">{profile.tier}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Calibrated</div>
                  <div className="text-sm font-mono-tabular font-bold text-white">
                    {profile.disciplines_completed} / 13
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Disciplines Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl text-white">Benchmark Disciplines</h2>
            <p className="text-sm text-slate-400">
              Select any discipline for ranked calibration, real-time percentiles, and global leaderboards.
            </p>
          </div>

          <div className="flex items-center gap-1 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {(
              [
                ['all', 'All (13)'],
                ['cognitive', 'Cognitive & Reflex (8)'],
                ['perceptual', 'Perceptual Lab (5)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  filter === key
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((game) => {
            const Icon = getGameIcon(game.id);
            const pStyle = PILLAR_STYLES[game.pillar];
            return (
              <button
                key={game.id}
                onClick={() => onNavigate(`/play/${game.slug}`)}
                className="group text-left glass-panel rounded-2xl p-5 hover:border-cyan-400/40 hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.09] flex items-center justify-center text-cyan-300 group-hover:bg-cyan-500/15 group-hover:border-cyan-400/30 transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${pStyle.color}`}
                    >
                      {pStyle.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-lg text-white group-hover:text-cyan-300 transition">
                      {game.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{game.tagline}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  {game.personal_best ? (
                    <span className="flex items-center gap-1.5 text-emerald-300 font-mono-tabular font-semibold">
                      <Trophy className="w-3.5 h-3.5 text-amber-300" />
                      PB: {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                    </span>
                  ) : (
                    <span className="text-slate-500">Unranked — Play to calibrate</span>
                  )}

                  <span className="text-slate-500 font-mono-tabular">
                    {game.global_runs.toLocaleString()} runs
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
