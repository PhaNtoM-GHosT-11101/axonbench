import { useEffect } from 'react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { displayTitle } from '../games/registry';
import { launchConfetti } from '../lib/fx';
import { rankColor } from '../lib/scoring';
import type { GameCatalogItem, SubmitRunResponse } from '../types/api';
import { AnimatedNumber } from './AnimatedNumber';
import { BellCurveChart } from './BellCurveChart';

interface ResultModalProps {
  game: GameCatalogItem;
  result: SubmitRunResponse;
  onRetry: () => void;
  onNextGame?: () => void;
  nextGameLabel?: string;
}

export function ResultModal({
  game,
  result,
  onRetry,
  onNextGame,
  nextGameLabel,
}: ResultModalProps) {
  const topPercent = Math.max(0.1, 100 - result.percentile);
  const decimals = game.unit === 'pts' ? 1 : 0;

  useEffect(() => {
    if (result.is_personal_best || result.normalized_score >= 84) {
      launchConfetti();
    }
  }, [result.run_id, result.is_personal_best, result.normalized_score]);

  return (
    <div className="surface-card rounded-3xl p-6 sm:p-8 animate-pop-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono-tabular text-xs font-extrabold uppercase tracking-widest text-[#00E5FF]">
              {displayTitle(game)}
            </span>
            {result.is_personal_best && (
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-[#FF3B9A] to-[#FFD600] text-zinc-950">
                <Sparkles className="w-3 h-3" /> NEW PERSONAL BEST!
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-5xl sm:text-6xl font-display font-extrabold font-mono-tabular text-white">
              <AnimatedNumber value={result.raw_value} decimals={decimals} />{' '}
              <span className="text-xl font-bold text-zinc-400">{game.unit}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right font-mono-tabular">
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider">Global Standing</div>
            <div className="text-xl font-extrabold text-[#18FFB2]">
              Top <AnimatedNumber value={topPercent} decimals={1} suffix="%" />
            </div>
          </div>
          <div
            className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center font-display font-extrabold text-3xl ${rankColor(
              result.rank_grade
            )}`}
          >
            {result.rank_grade}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#090814] border border-white/10 p-4">
        <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-400 mb-2">
          <span>Population Curve</span>
          <span>
            Median {result.distribution.median} {game.unit} · Neuro-Index {result.neuro_profile.neuro_index}
          </span>
        </div>
        <BellCurveChart distribution={result.distribution} userValue={result.raw_value} accentColor="#00E5FF" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onRetry}
          className="px-7 py-3 btn-primary text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Play Again
        </button>

        {onNextGame && (
          <button
            onClick={onNextGame}
            className="px-5 py-3 btn-outline text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {nextGameLabel ?? 'Next Game'} <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
