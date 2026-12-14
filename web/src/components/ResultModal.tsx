import { ArrowRight, Award, RotateCcw, Sparkles } from 'lucide-react';
import type { GameCatalogItem, SubmitRunResponse } from '../types/api';
import { formatRawMetric, rankColor } from '../lib/scoring';
import { BellCurveChart } from './BellCurveChart';

interface ResultModalProps {
  game: GameCatalogItem;
  result: SubmitRunResponse;
  onRetry: () => void;
  onBackHome: () => void;
}

export function ResultModal({ game, result, onRetry, onBackHome }: ResultModalProps) {
  const topPercent = Math.max(0.1, 100 - result.percentile);

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-8 animate-pop-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              {game.name} • Telemetry Recorded
            </span>
            {result.is_personal_best && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                <Sparkles className="w-3 h-3" /> NEW PERSONAL BEST
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl sm:text-5xl font-display font-bold font-mono-tabular text-white">
              {formatRawMetric(result.raw_value, game.unit)}
            </span>
            <span className="text-sm text-slate-400 font-mono-tabular">
              Score {result.normalized_score.toFixed(1)}/100
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-slate-400">Global Standing</div>
            <div className="text-lg font-bold text-emerald-300 font-mono-tabular">
              Top {topPercent.toFixed(1)}%
            </div>
          </div>
          <div
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center font-display font-bold text-2xl ${rankColor(
              result.rank_grade
            )}`}
          >
            {result.rank_grade}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
          <div className="text-[11px] text-slate-400">Percentile</div>
          <div className="text-lg font-bold font-mono-tabular text-white">
            {result.percentile.toFixed(1)}th
          </div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
          <div className="text-[11px] text-slate-400">Neuro-Index</div>
          <div className="text-lg font-bold font-mono-tabular text-cyan-300 flex items-center gap-1.5">
            {result.neuro_profile.neuro_index}
            <span className="text-[11px] font-sans text-slate-400">{result.neuro_profile.tier}</span>
          </div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
          <div className="text-[11px] text-slate-400">Previous PB</div>
          <div className="text-lg font-bold font-mono-tabular text-slate-200">
            {result.previous_best !== null
              ? formatRawMetric(result.previous_best, game.unit)
              : 'First Run'}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-black/35 border border-white/[0.06] p-4">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span className="flex items-center gap-1.5 font-medium text-slate-300">
            <Award className="w-3.5 h-3.5 text-cyan-400" />
            Population Distribution Curve
          </span>
          <span className="font-mono-tabular">
            Mean {result.distribution.mean} {game.unit}
          </span>
        </div>
        <BellCurveChart distribution={result.distribution} userValue={result.raw_value} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          onClick={onBackHome}
          className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-sm font-medium text-slate-200 transition flex items-center gap-2 cursor-pointer"
        >
          All Disciplines <ArrowRight className="w-4 h-4" />
        </button>
        <button
          onClick={onRetry}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm hover:opacity-95 transition flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          <RotateCcw className="w-4 h-4" /> Run Again
        </button>
      </div>
    </div>
  );
}
