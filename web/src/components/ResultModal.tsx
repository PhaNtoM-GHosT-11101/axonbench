import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { displayTitle } from '../games/registry';
import type { GameCatalogItem, SubmitRunResponse } from '../types/api';
import { rankColor } from '../lib/scoring';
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

  return (
    <div className="surface-card rounded-2xl p-6 sm:p-8 animate-pop-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono-tabular text-xs font-bold uppercase tracking-widest text-[#28DCFF]">
              {displayTitle(game)}
            </span>
            {result.is_personal_best && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                <Sparkles className="w-3 h-3" /> NEW PERSONAL BEST
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl sm:text-5xl font-display font-extrabold font-mono-tabular text-white">
              <AnimatedNumber value={result.raw_value} decimals={decimals} />{' '}
              <span className="text-lg font-medium text-zinc-400">{game.unit}</span>
            </span>
            <span className="text-xs text-zinc-400 font-mono-tabular">
              {result.normalized_score.toFixed(1)} / 100
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right font-mono-tabular">
            <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Standing</div>
            <div className="text-lg font-bold text-emerald-300">
              Top <AnimatedNumber value={topPercent} decimals={1} suffix="%" />
            </div>
          </div>
          <div
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center font-display font-extrabold text-2xl ${rankColor(
              result.rank_grade
            )}`}
          >
            {result.rank_grade}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-[#090C13] border border-white/[0.07] p-4">
        <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-400 mb-2">
          <span>Population Bell Curve</span>
          <span>
            Median {result.distribution.median} {game.unit} · Neuro-Index {result.neuro_profile.neuro_index}
          </span>
        </div>
        <BellCurveChart distribution={result.distribution} userValue={result.raw_value} accentColor="#28DCFF" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onRetry}
          className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Play Again
        </button>

        {onNextGame && (
          <button
            onClick={onNextGame}
            className="px-5 py-2.5 btn-outline text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {nextGameLabel ?? 'Next Discipline'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
