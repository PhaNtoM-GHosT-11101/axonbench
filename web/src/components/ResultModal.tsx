import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { displayTitle } from '../games/registry';
import type { GameCatalogItem, SubmitRunResponse } from '../types/api';
import { formatRawMetric, rankColor } from '../lib/scoring';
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

  return (
    <div className="surface-card rounded-3xl p-6 sm:p-8 animate-pop-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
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
              {formatRawMetric(result.raw_value, game.unit)}
            </span>
            <span className="text-sm text-zinc-400 font-mono-tabular">
              {result.normalized_score.toFixed(1)} / 100
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[11px] text-zinc-400 uppercase tracking-wider">Standing</div>
            <div className="text-lg font-extrabold text-emerald-300 font-mono-tabular">
              Top {topPercent.toFixed(1)}%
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

      <div className="rounded-2xl bg-black/40 border border-white/[0.06] p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
          <span>Population Distribution</span>
          <span className="font-mono-tabular">
            Median {result.distribution.median} {game.unit} • Neuro-Index {result.neuro_profile.neuro_index}
          </span>
        </div>
        <BellCurveChart distribution={result.distribution} userValue={result.raw_value} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onRetry}
          className="px-6 py-3 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-sm hover:brightness-105 transition inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          <RotateCcw className="w-4 h-4" /> Play Again
        </button>

        {onNextGame && (
          <button
            onClick={onNextGame}
            className="px-5 py-3 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-sm font-semibold text-white transition inline-flex items-center gap-2 cursor-pointer"
          >
            {nextGameLabel ?? 'Next Discipline'} <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
