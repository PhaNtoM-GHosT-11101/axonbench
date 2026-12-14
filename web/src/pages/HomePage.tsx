import { useState } from 'react';
import { ArrowRight, Calendar, Flame, Layers, Play, Sparkles, Trophy } from 'lucide-react';
import { DISCIPLINE_META, getGameIcon } from '../games/registry';
import { formatRawMetric, rankColor } from '../lib/scoring';
import type { DailyFetchResponse, GameCatalogItem, NeuroProfile } from '../types/api';

interface HomePageProps {
  games: GameCatalogItem[];
  daily: DailyFetchResponse | null;
  profile: NeuroProfile | null;
  onNavigate: (path: string) => void;
}

function formatUtcDatePretty(dayUtc?: string): string {
  if (!dayUtc) return 'Today';
  const d = new Date(`${dayUtc}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dayUtc;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function HomePage({ games, daily, profile, onNavigate }: HomePageProps) {
  const [tab, setTab] = useState<'all' | 'cognitive' | 'perceptual'>('all');

  const cognitive = games.filter((g) => g.category === 'cognitive');
  const perceptual = games.filter((g) => g.category === 'perceptual');

  return (
    <div className="space-y-8 animate-stage-enter">
      {/* Compact Hero Bar: Daily Perceptle + Combine + Neuro-Index all visible immediately */}
      <section className="grid lg:grid-cols-12 gap-4">
        {/* Daily Perceptual Gauntlet Hero Card */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-mono-tabular font-semibold uppercase tracking-widest text-[#28DCFF]">
              <Calendar className="w-3.5 h-3.5" />
              Perceptle Daily #{daily?.challenge.challenge_number ?? '—'} ·{' '}
              {formatUtcDatePretty(daily?.challenge.day_utc)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-amber-300 font-semibold">
              <Flame className="w-3.5 h-3.5" /> {daily?.current_streak ?? 0}d streak
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
              Daily Perceptual &amp; Human Benchmark
            </h1>
            <p className="text-sm text-zinc-400">
              5 daily sensory instinct tests (Count · Track · Angle · Tempo · Split) plus 8 full Human Benchmark challenges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              onClick={() => onNavigate('/daily')}
              className="px-5 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-zinc-950" />
              {daily?.completed
                ? `View Daily (${daily.completed.total_score.toFixed(1)})`
                : 'Play Daily Challenge'}
            </button>

            <button
              onClick={() => onNavigate('/archive')}
              className="px-4 py-2.5 btn-outline text-xs cursor-pointer"
            >
              Archive
            </button>

            {daily?.completed && (
              <span className="ml-auto flex items-center gap-2 font-mono-tabular text-xs">
                <span className="tracking-wider">{daily.completed.emoji_grid}</span>
                <span className={`px-1.5 py-0.5 rounded-md border font-bold ${rankColor(daily.completed.rank_grade)}`}>
                  {daily.completed.rank_grade}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Human Benchmark Combine + Neuro-Index Card */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold uppercase tracking-widest text-violet-300">
              <Layers className="w-3.5 h-3.5" /> Human Benchmark Combine
            </span>
            {profile && profile.disciplines_completed > 0 && (
              <button
                onClick={() => onNavigate('/profile')}
                className="text-xs font-mono-tabular text-zinc-300 hover:text-[#28DCFF] cursor-pointer"
              >
                Index <span className="text-[#28DCFF] font-bold">{profile.neuro_index}</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display font-bold text-xl text-white">5-Stage Brain Sprint</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Reaction Time → Aim Trainer → Chimp Test → Number Memory → Typing Speed in one continuous run.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => onNavigate('/combine')}
              className="px-5 py-2.5 btn-outline border-[#28DCFF]/35 text-[#28DCFF] hover:border-[#28DCFF]/70 text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Start Brain Sprint
            </button>
            <button
              onClick={() => onNavigate('/profile')}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              {profile?.disciplines_completed ?? 0}/13 Done <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Filter Tabs + Immediate Visible Grid of All Human Benchmark + Perceptual Games */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/[0.07]">
            {(
              [
                ['all', `All Games (${games.length})`],
                ['cognitive', `Human Benchmark (${cognitive.length})`],
                ['perceptual', `Perceptual Lab (${perceptual.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  tab === id
                    ? 'bg-[#28DCFF] text-zinc-950 font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-xs text-zinc-500 font-mono-tabular">
            {daily?.participants_today ?? 0} daily runs today
          </span>
        </div>

        {(tab === 'all' || tab === 'cognitive') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-white">
                Human Benchmark Suite
              </h2>
              <span className="text-xs text-zinc-500">Reflex, Aim, Memory, Verbal &amp; Typing</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {cognitive.map((game) => {
                const meta = DISCIPLINE_META[game.id];
                const Icon = getGameIcon(game.id);
                return (
                  <button
                    key={game.id}
                    onClick={() => onNavigate(`/play/${game.slug}`)}
                    className="group surface-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/10 bg-white/[0.04] group-hover:scale-105 transition-transform"
                          style={{ color: meta.accentHex }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.04] text-zinc-400">
                          {meta.codename}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display font-bold text-base text-white group-hover:text-[#28DCFF] transition-colors">
                          {meta.plainTitle}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{meta.howToPlay}</p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono-tabular">
                      {game.personal_best ? (
                        <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                          <Trophy className="w-3 h-3 text-amber-300" />
                          {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                        </span>
                      ) : (
                        <span className="text-zinc-500 group-hover:text-zinc-300 transition-colors">
                          Play test →
                        </span>
                      )}
                      <span className="text-zinc-600">{game.unit}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(tab === 'all' || tab === 'perceptual') && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-white">
                Perceptual Unlimited Lab
              </h2>
              <span className="text-xs text-zinc-500">Normal / Hard / Extreme Practice</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {perceptual.map((game) => {
                const meta = DISCIPLINE_META[game.id];
                const Icon = getGameIcon(game.id);
                return (
                  <button
                    key={game.id}
                    onClick={() => onNavigate(`/play/${game.slug}`)}
                    className="group surface-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 group-hover:scale-105 transition-transform">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.04] text-zinc-400">
                          {meta.codename}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display font-bold text-base text-white group-hover:text-emerald-300 transition-colors">
                          {meta.plainTitle}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{meta.howToPlay}</p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono-tabular">
                      {game.personal_best ? (
                        <span className="text-emerald-300 font-semibold">
                          PB {game.personal_best.best_raw_value.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-zinc-500 group-hover:text-zinc-300 transition-colors">
                          Practice →
                        </span>
                      )}
                      <span className="text-zinc-600">0–100</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
