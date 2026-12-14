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
    <div className="surface-card rounded-[4px] p-6 sm:p-8 animate-pop-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono-tabular text-xs font-bold uppercase tracking-widest text-[#28DCFF]">
              {displayTitle(game)}
            </span>
            {result.is_personal_best && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-mono-tabular font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                <Sparkles className="w-3 h-3" /> NEW PB
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl sm:text-5xl font-mono-tabular font-bold text-white">
              {formatRawMetric(result.raw_value, game.unit)}
            </span>
            <span className="text-xs text-zinc-400 font-mono-tabular">
              {result.normalized_score.toFixed(1)} / 100
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right font-mono-tabular">
            <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Percentile</div>
            <div className="text-lg font-bold text-emerald-300">
              Top {topPercent.toFixed(1)}%
            </div>
          </div>
          <div
            className={`w-14 h-14 rounded-[4px] border flex items-center justify-center font-mono-tabular font-bold text-2xl ${rankColor(
              result.rank_grade
            )}`}
          >
            {result.rank_grade}
          </div>
        </div>
      </div>

      <div className="rounded-[3px] bg-[#0C0F14] border border-white/[0.08] p-4">
        <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-400 mb-2">
          <span>Distribution</span>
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
            {nextGameLabel ?? 'Next'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
