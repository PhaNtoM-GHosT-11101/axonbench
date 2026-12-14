import { useState } from 'react';
import { Calendar, Flame, Layers, Play, Sparkles, Trophy, Zap } from 'lucide-react';
import { DISCIPLINE_META, getGameIcon } from '../games/registry';
import { formatRawMetric, rankColor } from '../lib/scoring';
import type { DailyFetchResponse, GameCatalogItem, NeuroProfile } from '../types/api';

interface HomePageProps {
  games: GameCatalogItem[];
  daily: DailyFetchResponse | null;
  profile: NeuroProfile | null;
  onNavigate: (path: string) => void;
}

export function HomePage({ games, daily, profile, onNavigate }: HomePageProps) {
  const [tab, setTab] = useState<'all' | 'cognitive' | 'perceptual'>('all');

  const cognitive = games.filter((g) => g.category === 'cognitive');
  const perceptual = games.filter((g) => g.category === 'perceptual');
  const shown =
    tab === 'cognitive' ? cognitive : tab === 'perceptual' ? perceptual : games;

  const xpLevel = Math.max(1, Math.floor((profile?.neuro_index ?? 0) / 100) + 1);
  const xpProgress = (profile?.neuro_index ?? 0) % 100;

  return (
    <div className="space-y-9 animate-stage-enter">
      {/* Bold Maximalist Dual Spotlight */}
      <section className="grid lg:grid-cols-12 gap-5">
        {/* Daily Challenge Maximalist Showcase */}
        <div className="lg:col-span-7 relative rounded-3xl p-7 overflow-hidden border-2 border-[#FF3B9A]/40 bg-gradient-to-br from-[#28123A] via-[#171230] to-[#0D1426] shadow-[0_20px_55px_rgba(255,59,154,0.18)] flex flex-col justify-between gap-6">
          <Calendar className="w-40 h-40 text-[#FF3B9A]/15 absolute -right-8 -bottom-8 -rotate-12 pointer-events-none" />

          <div className="flex flex-wrap items-center justify-between gap-2 relative">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF3B9A]/25 border border-[#FF3B9A]/50 text-pink-200 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Daily #{daily?.challenge.challenge_number ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-mono-tabular font-bold">
              <Flame className="w-3.5 h-3.5 fill-amber-300" /> {daily?.current_streak ?? 0}d Streak
            </span>
          </div>

          <div className="space-y-2 relative max-w-xl">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight leading-tight">
              Train Your{' '}
              <span className="bg-gradient-to-r from-[#00E5FF] via-[#18FFB2] to-[#FFD600] bg-clip-text text-transparent">
                Brain &amp; Instincts
              </span>
            </h1>
            <p className="text-sm text-zinc-200/80">
              Play today&apos;s 5-round Perceptle challenge or jump straight into all 8 Human Benchmark games.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 relative">
            <button
              onClick={() => onNavigate('/daily')}
              className="px-6 py-3 btn-hot text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-zinc-950" />
              {daily?.completed
                ? `Daily Score: ${daily.completed.total_score.toFixed(1)}`
                : 'Play Daily Challenge'}
            </button>

            <button
              onClick={() => onNavigate('/archive')}
              className="px-4 py-3 btn-outline text-xs cursor-pointer"
            >
              Archive
            </button>

            {daily?.completed && (
              <span className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/35 border border-white/15 font-mono-tabular text-xs">
                <span>{daily.completed.emoji_grid}</span>
                <span className={`px-1.5 py-0.5 rounded font-extrabold ${rankColor(daily.completed.rank_grade)}`}>
                  {daily.completed.rank_grade}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* 5-Stage Brain Sprint + Player XP Card */}
        <div className="lg:col-span-5 relative rounded-3xl p-7 overflow-hidden border-2 border-[#00E5FF]/35 bg-gradient-to-br from-[#0F2638] via-[#12162E] to-[#130E26] shadow-[0_20px_55px_rgba(0,229,255,0.14)] flex flex-col justify-between gap-5">
          <Zap className="w-40 h-40 text-[#00E5FF]/10 absolute -right-8 -bottom-8 rotate-12 pointer-events-none" />

          <div className="flex items-center justify-between relative">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00E5FF]/20 border border-[#00E5FF]/40 text-cyan-200 text-xs font-extrabold uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" /> Brain Sprint
            </span>
            <button
              onClick={() => onNavigate('/profile')}
              className="px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-[11px] font-mono-tabular font-bold text-white hover:border-cyan-300 cursor-pointer"
            >
              LVL {xpLevel} · {profile?.tier ?? 'Initiate'}
            </button>
          </div>

          <div className="space-y-2 relative">
            <h2 className="font-display font-extrabold text-2xl text-white">
              Human Benchmark Combine
            </h2>
            <p className="text-xs text-zinc-300/80 leading-relaxed">
              5 classic cognitive tests chained back-to-back into one Neuro-Index rating &amp; radar card.
            </p>
          </div>

          {/* XP Progress Strip */}
          <div className="space-y-1.5 relative">
            <div className="flex justify-between text-[11px] font-mono-tabular text-zinc-300">
              <span>Neuro-Index: <strong className="text-[#00E5FF]">{profile?.neuro_index ?? 0}</strong></span>
              <span>{profile?.disciplines_completed ?? 0}/13 Unlocked</span>
            </div>
            <div className="h-2.5 rounded-full bg-black/45 border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] via-[#18FFB2] to-[#FFD600] transition-all duration-500"
                style={{ width: `${Math.max(8, xpProgress)}%` }}
              />
            </div>
          </div>

          <div className="relative">
            <button
              onClick={() => onNavigate('/combine')}
              className="w-full py-3 btn-primary text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Start 5-Test Sprint
            </button>
          </div>
        </div>
      </section>

      {/* Spacious Maximalist Arcade Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-white/[0.04] p-1.5 rounded-2xl border border-white/[0.1]">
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
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === id
                    ? 'bg-gradient-to-r from-[#00E5FF] to-[#18FFB2] text-zinc-950 shadow-sm'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono-tabular text-zinc-400">
            Click any card to launch immediately
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {shown.map((game) => {
            const meta = DISCIPLINE_META[game.id];
            const Icon = getGameIcon(game.id);
            return (
              <button
                key={game.id}
                onClick={() => onNavigate(`/play/${game.slug}`)}
                className={`group relative overflow-hidden rounded-3xl p-6 text-left border-2 border-white/[0.1] bg-[#121124] bg-gradient-to-br ${meta.cardGradient} transition-all duration-200 hover:-translate-y-1 ${meta.borderGlow} flex flex-col justify-between gap-5 min-h-[188px] cursor-pointer`}
              >
                {/* Expressive Maximalist Corner Watermark */}
                <Icon
                  className="w-28 h-28 absolute -right-5 -bottom-5 opacity-[0.09] group-hover:opacity-[0.18] group-hover:scale-110 transition-all duration-300 pointer-events-none"
                  style={{ color: meta.accentHex }}
                />

                <div className="space-y-3 relative">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center border-2 border-white/15 bg-black/35 shadow-inner group-hover:scale-110 transition-transform"
                      style={{ color: meta.accentHex }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full border ${meta.badgeClass}`}>
                      {meta.codename}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display font-extrabold text-xl text-white tracking-tight">
                      {meta.plainTitle}
                    </h3>
                    <p className="text-xs text-zinc-300/85 mt-1 leading-snug">{meta.howToPlay}</p>
                  </div>
                </div>

                <div className="relative pt-2 flex items-center justify-between text-xs font-mono-tabular">
                  {game.personal_best ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 font-bold text-[#18FFB2]">
                      <Trophy className="w-3.5 h-3.5 text-[#FFD600]" />
                      {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                    </span>
                  ) : (
                    <span className="font-bold text-white/80 group-hover:text-white transition-colors">
                      Play Now →
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
