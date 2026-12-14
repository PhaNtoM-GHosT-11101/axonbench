import {
  ChevronDown,
  Compass,
  Crosshair,
  Navigation,
  Radio,
  Scissors,
  Sparkles,
  Trophy,
} from 'lucide-react';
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
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function HomePage({ games, daily, profile, onNavigate }: HomePageProps) {
  const cognitive = games.filter((g) => g.category === 'cognitive');
  const perceptual = games.filter((g) => g.category === 'perceptual');

  const scrollToLab = () => {
    document.getElementById('benchmarks-grid')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-16 pb-10">
      {/* Perceptle-Inspired Centered Minimal Hero */}
      <section className="min-h-[74vh] flex flex-col items-center justify-center text-center px-2">
        <div className="max-w-lg w-full flex flex-col items-center space-y-6">
          <h1 className="font-mono-tabular font-bold text-3xl sm:text-5xl tracking-[0.28em] sm:tracking-[0.34em] text-white pl-[0.28em]">
            AXONBENCH
          </h1>

          <div className="font-mono-tabular text-xs sm:text-sm text-zinc-400 tracking-wide">
            #{daily?.challenge.challenge_number ?? '—'} &nbsp;·&nbsp;{' '}
            {formatUtcDatePretty(daily?.challenge.day_utc)}
            {daily && daily.current_streak > 0 && (
              <span className="text-amber-300 ml-2">· {daily.current_streak}d streak</span>
            )}
          </div>

          {/* Minimal 5-icon Perceptual Calibration Strip */}
          <div className="flex items-center justify-center gap-5 text-zinc-300 py-1">
            <Sparkles className="w-5 h-5 text-[#28DCFF]" />
            <Navigation className="w-5 h-5 text-rose-400" />
            <Compass className="w-5 h-5 text-sky-300" />
            <Radio className="w-5 h-5 text-amber-300" />
            <Scissors className="w-5 h-5 text-emerald-300" />
          </div>

          <p className="text-sm sm:text-base text-zinc-300 max-w-md leading-relaxed">
            Five tiny tests of perceptual instinct. Eight classic Human Benchmark challenges. One calibrated Neuro-Index.
          </p>

          {/* Daily status pill if completed today */}
          {daily?.completed && (
            <div className="flex items-center gap-3 px-4 py-2 border border-white/[0.15] bg-[#10141C] rounded-[3px] font-mono-tabular text-xs">
              <span className="tracking-widest text-sm">{daily.completed.emoji_grid}</span>
              <span className="text-white font-bold">{daily.completed.total_score.toFixed(1)}/100</span>
              <span className={`px-1.5 py-0.5 border text-[11px] font-bold rounded-[2px] ${rankColor(daily.completed.rank_grade)}`}>
                {daily.completed.rank_grade}
              </span>
            </div>
          )}

          {/* Crisp Perceptle Action Stack */}
          <div className="w-full max-w-[300px] space-y-2.5 pt-1">
            <button
              onClick={() => onNavigate('/daily')}
              className="w-full py-3 btn-primary text-sm tracking-wide cursor-pointer"
            >
              {daily?.completed ? 'View Daily Score' : 'Play'}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => onNavigate('/archive')}
                className="py-2.5 btn-outline text-xs cursor-pointer"
              >
                Archive
              </button>
              <button
                onClick={scrollToLab}
                className="py-2.5 btn-outline text-xs cursor-pointer"
              >
                Keep playing
              </button>
            </div>

            <button
              onClick={() => onNavigate('/combine')}
              className="w-full py-2.5 btn-outline text-xs flex items-center justify-center gap-2 text-[#28DCFF] border-[#28DCFF]/35 hover:border-[#28DCFF]/75 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" /> Human Benchmark Combine (5 Tests)
            </button>
          </div>

          <div className="flex items-center gap-4 pt-2 text-[11px] font-mono-tabular text-zinc-500">
            <span>{daily?.participants_today ?? 0} calibrated today</span>
            {profile && profile.disciplines_completed > 0 && (
              <button
                onClick={() => onNavigate('/profile')}
                className="text-zinc-300 hover:text-[#28DCFF] transition cursor-pointer"
              >
                Neuro-Index: <span className="text-[#28DCFF] font-bold">{profile.neuro_index}</span> ({profile.tier})
              </button>
            )}
          </div>

          <button
            onClick={scrollToLab}
            className="pt-4 text-zinc-600 hover:text-zinc-300 transition flex items-center gap-1 text-[11px] font-mono-tabular cursor-pointer"
          >
            <span>All 13 Benchmarks</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Human Benchmark + Unlimited Perceptual Index */}
      <section id="benchmarks-grid" className="max-w-5xl mx-auto space-y-12 pt-4 border-t border-white/[0.08]">
        {/* Cognitive Suite */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-mono-tabular font-bold text-sm uppercase tracking-[0.18em] text-white">
                Human Benchmark Suite
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                Reflex latency, aim accuracy, spatial &amp; working memory, verbal recall, typing WPM
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-500">{cognitive.length} tests</span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {cognitive.map((game) => {
              const meta = DISCIPLINE_META[game.id];
              const Icon = getGameIcon(game.id);
              return (
                <button
                  key={game.id}
                  onClick={() => onNavigate(`/play/${game.slug}`)}
                  className={`surface-card rounded-[4px] p-4 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer ${meta.glowClass}`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Icon className="w-4 h-4" style={{ color: meta.accentHex }} />
                      <span className="font-mono-tabular text-[10px] uppercase tracking-widest text-zinc-500">
                        {meta.codename}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-mono-tabular font-semibold text-sm text-white">
                        {meta.plainTitle}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1 leading-snug">{meta.howToPlay}</p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-xs font-mono-tabular">
                    {game.personal_best ? (
                      <span className="text-[#28DCFF] font-semibold inline-flex items-center gap-1">
                        <Trophy className="w-3 h-3 text-amber-300" />
                        {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                      </span>
                    ) : (
                      <span className="text-zinc-500">Start →</span>
                    )}
                    <span className="text-zinc-600">{game.unit}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Perceptual Unlimited Suite */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-mono-tabular font-bold text-sm uppercase tracking-[0.18em] text-white">
                Perceptual Unlimited Mode
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                Unlimited practice runs for all five Perceptle-style calibration challenges
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-500">{perceptual.length} tests</span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {perceptual.map((game) => {
              const meta = DISCIPLINE_META[game.id];
              const Icon = getGameIcon(game.id);
              return (
                <button
                  key={game.id}
                  onClick={() => onNavigate(`/play/${game.slug}`)}
                  className={`surface-card rounded-[4px] p-4 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer ${meta.glowClass}`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Icon className="w-4 h-4 text-emerald-300" />
                      <span className="font-mono-tabular text-[10px] uppercase tracking-widest text-zinc-500">
                        {meta.codename}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-mono-tabular font-semibold text-sm text-white">
                        {meta.plainTitle}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1 leading-snug">{meta.howToPlay}</p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-xs font-mono-tabular">
                    {game.personal_best ? (
                      <span className="text-emerald-300 font-semibold">
                        PB {game.personal_best.best_raw_value.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-zinc-500">Practice →</span>
                    )}
                    <span className="text-zinc-600">0–100</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
