import { ArrowRight, Calendar, Flame, Layers, Play, Sparkles, Trophy } from 'lucide-react';
import { DISCIPLINE_META, getGameIcon } from '../games/registry';
import { formatRawMetric } from '../lib/scoring';
import type { DailyFetchResponse, GameCatalogItem, NeuroProfile } from '../types/api';

interface HomePageProps {
  games: GameCatalogItem[];
  daily: DailyFetchResponse | null;
  profile: NeuroProfile | null;
  onNavigate: (path: string) => void;
}

export function HomePage({ games, daily, profile, onNavigate }: HomePageProps) {
  const cognitive = games.filter((g) => g.category === 'cognitive');
  const perceptual = games.filter((g) => g.category === 'perceptual');

  return (
    <div className="space-y-12">
      {/* Clean Action-First Hero */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight text-white leading-[1.08]">
              Benchmark Your{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-300 bg-clip-text text-transparent">
                Mind &amp; Senses
              </span>
            </h1>
            <p className="text-zinc-400 text-sm sm:text-base">
              Pick a guided sprint or launch any of the 13 precision tests directly. Zero signup required.
            </p>
          </div>

          {profile && profile.disciplines_completed > 0 && (
            <button
              onClick={() => onNavigate('/profile')}
              className="flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] transition cursor-pointer"
            >
              <div className="text-left">
                <div className="text-[10px] uppercase tracking-wider text-zinc-400">Neuro-Index</div>
                <div className="font-mono-tabular font-extrabold text-xl text-cyan-300">
                  {profile.neuro_index}{' '}
                  <span className="text-xs font-sans text-emerald-300 font-semibold">{profile.tier}</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-400" />
            </button>
          )}
        </div>

        {/* Two Flagship Guided Workflows */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Daily 5-Round Perceptual Gauntlet */}
          <div className="surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden group">
            <div className="absolute -right-14 -top-14 w-44 h-44 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
            <div className="space-y-3 relative">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  <Calendar className="w-3.5 h-3.5" />
                  Daily Calibration #{daily?.challenge.challenge_number ?? '—'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-amber-300 font-semibold">
                  <Flame className="w-3.5 h-3.5" /> {daily?.current_streak ?? 0}d streak
                </span>
              </div>

              <h2 className="font-display font-extrabold text-2xl text-white">
                5-Round Perceptual Gauntlet
              </h2>
              <p className="text-sm text-zinc-400">
                Count dots, track projectiles, lock angles, hold tempo, and slice lines. Same global seed today for everyone.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 relative pt-1">
              {daily?.completed ? (
                <div className="flex items-center gap-3">
                  <span className="text-xl tracking-wider">{daily.completed.emoji_grid}</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {daily.completed.total_score.toFixed(1)}/100 ({daily.completed.rank_grade})
                  </span>
                </div>
              ) : (
                <span className="text-xs text-zinc-500 font-mono-tabular">
                  ~90 seconds • {daily?.participants_today ?? 0} played today
                </span>
              )}

              <button
                onClick={() => onNavigate('/daily')}
                className="px-5 py-2.5 rounded-xl bg-emerald-400 text-zinc-950 font-bold text-sm hover:brightness-105 transition inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 shrink-0"
              >
                <Play className="w-4 h-4 fill-zinc-950" />
                {daily?.completed ? 'View Scorecard' : 'Play Daily'}
              </button>
            </div>
          </div>

          {/* 3-Minute Cognitive Brain Sprint */}
          <div className="surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden group">
            <div className="absolute -right-14 -top-14 w-44 h-44 rounded-full bg-cyan-500/15 blur-2xl pointer-events-none" />
            <div className="space-y-3 relative">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Layers className="w-3.5 h-3.5" /> Guided Cognitive Combine
                </span>
                <span className="text-xs font-mono-tabular text-zinc-400">5 Tests • 1 Score</span>
              </div>

              <h2 className="font-display font-extrabold text-2xl text-white">
                3-Minute Brain Sprint
              </h2>
              <p className="text-sm text-zinc-400">
                Chain Reaction Time, Aim Trainer, Chimp Test, Number Memory, and Typing Speed into a single Brain Tier card.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 relative pt-1">
              <span className="text-xs text-zinc-500 font-mono-tabular">
                Updates all personal bests &amp; Radar
              </span>
              <button
                onClick={() => onNavigate('/combine')}
                className="px-5 py-2.5 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-sm hover:brightness-105 transition inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20 shrink-0"
              >
                <Sparkles className="w-4 h-4" /> Start Sprint
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Cognitive & Motor Benchmarks */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white">Cognitive &amp; Motor Lab</h2>
            <p className="text-xs text-zinc-400">Reflexes, spatial memory, working recall, and typing speed</p>
          </div>
          <span className="text-xs font-mono-tabular text-zinc-500">{cognitive.length} games</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {cognitive.map((game) => {
            const meta = DISCIPLINE_META[game.id];
            const Icon = getGameIcon(game.id);
            return (
              <button
                key={game.id}
                onClick={() => onNavigate(`/play/${game.slug}`)}
                className={`surface-card rounded-2xl p-4 text-left flex flex-col justify-between gap-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${meta.glowClass}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`p-2 rounded-xl border ${meta.badgeClass}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-mono-tabular text-zinc-500">
                      {game.unit}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-white">{meta.plainTitle}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2">{meta.howToPlay}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  {game.personal_best ? (
                    <span className="font-mono-tabular font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Trophy className="w-3 h-3 text-amber-300" />
                      {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                    </span>
                  ) : (
                    <span className="text-zinc-500">Play now</span>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Perceptual Intuition Lab */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white">Perceptual Intuition Lab</h2>
            <p className="text-xs text-zinc-400">Practice any of the 5 sensory calibration rounds unlimited</p>
          </div>
          <span className="text-xs font-mono-tabular text-zinc-500">{perceptual.length} games</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {perceptual.map((game) => {
            const meta = DISCIPLINE_META[game.id];
            const Icon = getGameIcon(game.id);
            return (
              <button
                key={game.id}
                onClick={() => onNavigate(`/play/${game.slug}`)}
                className={`surface-card rounded-2xl p-4 text-left flex flex-col justify-between gap-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${meta.glowClass}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`p-2 rounded-xl border ${meta.badgeClass}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-mono-tabular text-zinc-500">0–100</span>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-white">{meta.plainTitle}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2">{meta.howToPlay}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  {game.personal_best ? (
                    <span className="font-mono-tabular font-bold text-emerald-300">
                      PB {game.personal_best.best_raw_value.toFixed(1)}
                    </span>
                  ) : (
                    <span className="text-zinc-500">Practice</span>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
