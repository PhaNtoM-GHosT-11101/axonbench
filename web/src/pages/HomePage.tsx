import { useState } from 'react';
import { Flame, Play, Trophy, Zap } from 'lucide-react';
import { CardArtwork } from '../components/CardArtwork';
import { DISCIPLINE_META } from '../games/registry';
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
  const shown = tab === 'cognitive' ? cognitive : tab === 'perceptual' ? perceptual : games;

  const xpLevel = Math.max(1, Math.floor((profile?.neuro_index ?? 0) / 100) + 1);
  const xpProgress = (profile?.neuro_index ?? 0) % 100;

  return (
    <div className="space-y-8 animate-stage-enter">
      {/* Crawling Funky Arcade Marquee */}
      <div className="overflow-hidden rounded-xl border-2 border-[#0E0D0B] bg-[#D9FF00] text-[#0E0D0B] py-2 shadow-[4px_4px_0px_#FF4D2E]">
        <div className="animate-marquee font-mono-tabular text-xs font-extrabold uppercase tracking-widest flex items-center gap-8 px-4">
          <span>⚡ REACTION TIME</span>
          <span>★</span>
          <span>🎯 AIM TRAINER</span>
          <span>★</span>
          <span>🧠 CHIMP TEST</span>
          <span>★</span>
          <span>⌨️ GHOST TYPING</span>
          <span>★</span>
          <span>🔥 DAILY #{daily?.challenge.challenge_number ?? '348'}</span>
          <span>★</span>
          <span>🥁 BEAT TEMPO</span>
          <span>★</span>
          <span>✂️ LINE SPLIT</span>
          <span>★</span>
          <span>⚡ REACTION TIME</span>
          <span>★</span>
          <span>🎯 AIM TRAINER</span>
          <span>★</span>
          <span>🧠 CHIMP TEST</span>
          <span>★</span>
          <span>⌨️ GHOST TYPING</span>
          <span>★</span>
          <span>🔥 DAILY #{daily?.challenge.challenge_number ?? '348'}</span>
        </div>
      </div>

      {/* Asymmetric Pop-Art Bento Hero */}
      <section className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Main Warm Cream Editorial Poster Block */}
        <div className="lg:col-span-8 rounded-3xl border-[3px] border-[#0E0D0B] bg-[#FFF6E5] text-[#0E0D0B] p-7 sm:p-9 shadow-[7px_7px_0px_#D9FF00] flex flex-col justify-between gap-6 relative overflow-hidden">
          {/* Decorative playful comic shapes */}
          <div className="hidden sm:block absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#FF73E6] border-[3px] border-[#0E0D0B] pointer-events-none" />
          <div className="hidden sm:block absolute right-14 top-16 w-12 h-12 rotate-12 bg-[#2E5BFF] border-[3px] border-[#0E0D0B] rounded-lg pointer-events-none" />

          <div className="flex flex-wrap items-center gap-2.5 relative">
            <span className="-rotate-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FF4D2E] text-[#FFF6E5] border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] text-xs font-mono-tabular font-extrabold uppercase">
              DAILY #{daily?.challenge.challenge_number ?? '—'} LIVE
            </span>
            <span className="rotate-1 inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] text-xs font-mono-tabular font-extrabold">
              <Flame className="w-3.5 h-3.5 fill-[#FF4D2E] text-[#FF4D2E]" /> {daily?.current_streak ?? 0}D STREAK
            </span>
          </div>

          <div className="relative space-y-2 max-w-xl">
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl leading-[1.02] tracking-tight text-[#0E0D0B]">
              Calibrate your{' '}
              <span className="font-serif-funk italic font-normal text-5xl sm:text-6xl text-[#2E5BFF]">
                weird
              </span>{' '}
              brain.
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#0E0D0B]/75 max-w-lg">
              Perceptle&apos;s 5 daily sensory puzzles + all 8 Human Benchmark tests, mashed into one fast arcade bench.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 relative pt-1">
            <button
              onClick={() => onNavigate('/daily')}
              className="px-6 py-3.5 btn-hot text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-[#FFF6E5]" />
              {daily?.completed
                ? `Daily Score: ${daily.completed.total_score.toFixed(1)}`
                : 'Play Daily Challenge'}
            </button>

            <button
              onClick={() => onNavigate('/combine')}
              className="px-6 py-3.5 btn-primary text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-[#0E0D0B]" /> 5-Test Brain Sprint
            </button>

            <button
              onClick={() => onNavigate('/archive')}
              className="px-4 py-3.5 rounded-xl border-2 border-[#0E0D0B] bg-white hover:bg-[#3DFFAE] text-[#0E0D0B] font-mono-tabular font-extrabold text-xs shadow-[3px_3px_0px_#0E0D0B] transition cursor-pointer"
            >
              ARCHIVE
            </button>

            {daily?.completed && (
              <span className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0E0D0B] text-[#FFF6E5] font-mono-tabular text-xs font-bold">
                <span>{daily.completed.emoji_grid}</span>
                <span className={`px-1.5 py-0.5 rounded font-extrabold ${rankColor(daily.completed.rank_grade)}`}>
                  {daily.completed.rank_grade}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Right Electric Cobalt Status Sticker Block */}
        <div className="lg:col-span-4 rounded-3xl border-[3px] border-[#0E0D0B] bg-[#2E5BFF] text-[#FFF6E5] p-6 sm:p-7 shadow-[7px_7px_0px_#FF73E6] flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-lg bg-[#0E0D0B] text-[#D9FF00] font-mono-tabular text-xs font-extrabold uppercase">
              PLAYER CARD
            </span>
            <span className="font-mono-tabular text-xs font-bold text-[#FFF6E5]/85">
              LVL {xpLevel}
            </span>
          </div>

          <div>
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[#FFF6E5]/75">
              Neuro-Index Rating
            </div>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className="font-display font-extrabold text-5xl font-mono-tabular text-[#D9FF00]">
                {profile?.neuro_index ?? 0}
              </span>
              <span className="font-serif-funk italic text-2xl text-[#FFF6E5]">
                {profile?.tier ?? 'Initiate'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] font-mono-tabular font-bold">
              <span>PROGRESS</span>
              <span>{profile?.disciplines_completed ?? 0} / 13 GAMES</span>
            </div>
            <div className="h-4 rounded-lg bg-[#0E0D0B] border-2 border-[#0E0D0B] p-0.5">
              <div
                className="h-full rounded-sm bg-[#3DFFAE] transition-all duration-500"
                style={{ width: `${Math.max(10, xpProgress)}%` }}
              />
            </div>
          </div>

          <button
            onClick={() => onNavigate('/profile')}
            className="w-full py-2.5 rounded-xl bg-[#FFF6E5] hover:bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] shadow-[3px_3px_0px_#0E0D0B] font-mono-tabular text-xs font-extrabold uppercase cursor-pointer transition"
          >
            Open Radar &amp; Badges →
          </button>
        </div>
      </section>

      {/* Filter Pills + Funky Color-Blocked Game Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `ALL GAMES (${games.length})`],
                ['cognitive', `HUMAN BENCHMARK (${cognitive.length})`],
                ['perceptual', `PERCEPTUAL LAB (${perceptual.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-4 py-2 rounded-xl font-mono-tabular text-xs font-extrabold border-2 transition cursor-pointer ${
                  tab === id
                    ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[3px_3px_0px_#FF73E6]'
                    : 'bg-[#171512] text-[#FFF6E5] border-[#FFF6E5]/30 hover:border-[#FFF6E5]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="font-mono-tabular text-xs text-[#FFF6E5]/60">
            PICK A TILE TO PLAY
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {shown.map((game) => {
            const meta = DISCIPLINE_META[game.id];
            const textColor = meta.inkText ? 'text-[#0E0D0B]' : 'text-[#FFF6E5]';
            const subTextColor = meta.inkText ? 'text-[#0E0D0B]/75' : 'text-[#FFF6E5]/80';

            return (
              <button
                key={game.id}
                onClick={() => onNavigate(`/play/${game.slug}`)}
                style={{
                  backgroundColor: meta.bgHex,
                  boxShadow: `6px 6px 0px ${meta.shadowColor}`,
                }}
                className={`group rounded-3xl p-5 text-left border-[3px] border-[#0E0D0B] transition-all duration-150 hover:-translate-y-1 ${meta.tiltClass} flex flex-col justify-between gap-4 min-h-[210px] relative overflow-hidden cursor-pointer ${textColor}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-lg border-2 text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider ${meta.badgeClass}`}
                  >
                    {meta.codename}
                  </span>

                  {/* Custom Hand-Crafted SVG Artwork */}
                  <div className="-mt-1 -mr-1 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-200">
                    <CardArtwork id={game.id} inkText={meta.inkText} />
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="font-display font-extrabold text-xl tracking-tight leading-tight">
                    {meta.plainTitle}
                  </h3>
                  <p className={`text-xs font-medium leading-snug ${subTextColor}`}>
                    {meta.howToPlay}
                  </p>
                </div>

                <div className="pt-2 border-t-2 border-[#0E0D0B]/15 flex items-center justify-between text-xs font-mono-tabular font-extrabold">
                  {game.personal_best ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0E0D0B] text-[#D9FF00]">
                      <Trophy className="w-3 h-3 text-[#FF73E6]" />
                      {formatRawMetric(game.personal_best.best_raw_value, game.unit)}
                    </span>
                  ) : (
                    <span>PLAY →</span>
                  )}
                  <span className="opacity-65 uppercase text-[10px]">{game.unit}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
