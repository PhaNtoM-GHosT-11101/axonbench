import { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { RadarChart } from '../components/RadarChart';
import { AimTrainerGame } from '../games/AimTrainerGame';
import { ChimpTestGame } from '../games/ChimpTestGame';
import { NumberMemoryGame } from '../games/NumberMemoryGame';
import { ReactionTimeGame, type GameCompletion } from '../games/ReactionTimeGame';
import { TypingSpeedGame } from '../games/TypingSpeedGame';
import { displayTitle } from '../games/registry';
import { startChallenge, submitRun } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { formatRawMetric, rankColor } from '../lib/scoring';
import type { GameCatalogItem, GameId, SubmitRunResponse } from '../types/api';

interface CombinePageProps {
  games: GameCatalogItem[];
  onRunRecorded: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const SPRINT_ORDER: GameId[] = [
  'reaction_time',
  'aim_trainer',
  'chimp_test',
  'number_memory',
  'typing_speed',
];

export function CombinePage({ games, onRunRecorded, onNavigate }: CombinePageProps) {
  const [step, setStep] = useState(0);
  const [legResult, setLegResult] = useState<SubmitRunResponse | null>(null);
  const [allResults, setAllResults] = useState<SubmitRunResponse[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sprintKey, setSprintKey] = useState(0);

  const tokenRef = useRef<string | null>(null);

  const currentGameId = SPRINT_ORDER[step];
  const currentGame = games.find((g) => g.id === currentGameId);
  const finished = allResults.length === SPRINT_ORDER.length && !legResult;

  const handleBeginLeg = async () => {
    setError(null);
    const resp = await startChallenge(currentGameId, 'ranked');
    tokenRef.current = resp.challenge_token;
  };

  const handleLegComplete = async (res: GameCompletion) => {
    setSubmitting(true);
    setError(null);
    try {
      let tok = tokenRef.current;
      if (!tok) {
        const started = await startChallenge(currentGameId, 'ranked');
        tok = started.challenge_token;
      }
      const submitted = await submitRun({
        challenge_token: tok,
        game_id: currentGameId,
        mode: 'ranked',
        raw_value: res.rawValue,
        duration_ms: res.durationMs,
        metadata: res.metadata,
      });
      tokenRef.current = null;
      soundEngine.fanfare(submitted.normalized_score >= 84);
      setLegResult(submitted);
      setAllResults((prev) => [...prev, submitted]);
      await onRunRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed saving sprint leg');
    } finally {
      setSubmitting(false);
    }
  };

  const advanceStep = () => {
    soundEngine.tick(760);
    setLegResult(null);
    if (step + 1 < SPRINT_ORDER.length) {
      setStep(step + 1);
    }
  };

  const restartSprint = () => {
    setStep(0);
    setLegResult(null);
    setAllResults([]);
    setError(null);
    tokenRef.current = null;
    setSprintKey((k) => k + 1);
  };

  const renderLegGame = () => {
    const key = `${sprintKey}-${currentGameId}`;
    switch (currentGameId) {
      case 'reaction_time':
        return <ReactionTimeGame key={key} onBeginRun={handleBeginLeg} onComplete={handleLegComplete} />;
      case 'aim_trainer':
        return <AimTrainerGame key={key} onBeginRun={handleBeginLeg} onComplete={handleLegComplete} />;
      case 'chimp_test':
        return <ChimpTestGame key={key} onBeginRun={handleBeginLeg} onComplete={handleLegComplete} />;
      case 'number_memory':
        return <NumberMemoryGame key={key} onBeginRun={handleBeginLeg} onComplete={handleLegComplete} />;
      case 'typing_speed':
        return <TypingSpeedGame key={key} onBeginRun={handleBeginLeg} onComplete={handleLegComplete} />;
      default:
        return null;
    }
  };

  const finalNeuro = allResults[allResults.length - 1]?.neuro_profile;
  const sprintMean =
    allResults.length > 0
      ? allResults.reduce((s, r) => s + r.normalized_score, 0) / allResults.length
      : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-300 inline-flex items-center gap-1.5">
            <Layers className="w-4 h-4" /> Cognitive Brain Sprint
          </div>
          <h1 className="font-display font-extrabold text-2xl text-white mt-0.5">
            5-Stage Human Benchmark Combine
          </h1>
        </div>
        <span className="text-xs font-mono-tabular text-zinc-400">
          Stage {Math.min(allResults.length + (legResult ? 0 : 1), SPRINT_ORDER.length)} / {SPRINT_ORDER.length}
        </span>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-5 gap-2">
        {SPRINT_ORDER.map((gid, idx) => {
          const done = idx < allResults.length && (!legResult || idx < step);
          const active = idx === step && !finished;
          return (
            <div
              key={gid}
              className={`rounded-xl px-2.5 py-2 border text-center text-xs font-semibold transition truncate ${
                done
                  ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                  : active
                  ? 'bg-white/[0.1] border-cyan-300 text-white'
                  : 'bg-white/[0.02] border-white/[0.06] text-zinc-500'
              }`}
            >
              {idx + 1}. {displayTitle(gid)}
            </div>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-sm text-rose-200">
          {error}
        </div>
      )}

      {finished && finalNeuro ? (
        <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6 animate-pop-in">
          <div className="grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-300">
                <Sparkles className="w-4 h-4" /> Brain Sprint Complete
              </div>
              <div>
                <div className="text-5xl font-display font-extrabold font-mono-tabular text-white">
                  {sprintMean.toFixed(1)}
                  <span className="text-base text-zinc-400 font-normal"> / 100 Sprint Avg</span>
                </div>
                <div className="text-sm text-cyan-300 font-semibold mt-1">
                  Updated Neuro-Index: <span className="font-mono-tabular font-bold">{finalNeuro.neuro_index}</span> ({finalNeuro.tier})
                </div>
              </div>

              <div className="space-y-2">
                {allResults.map((r) => {
                  const g = games.find((item) => item.id === r.game_id);
                  return (
                    <div
                      key={r.run_id}
                      className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.07] text-sm"
                    >
                      <span className="font-medium text-white">{displayTitle(r.game_id)}</span>
                      <div className="flex items-center gap-3 font-mono-tabular">
                        <span className="text-zinc-300">
                          {g ? formatRawMetric(r.raw_value, g.unit) : r.raw_value}
                        </span>
                        <span className={`px-2 py-0.5 rounded border text-xs font-bold ${rankColor(r.rank_grade)}`}>
                          {r.rank_grade}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-5">
              <RadarChart pillars={finalNeuro.pillars} size={260} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              onClick={restartSprint}
              className="px-6 py-3 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Run Another Sprint
            </button>
            <button
              onClick={() => onNavigate('/profile')}
              className="px-5 py-3 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              Full Neuro Profile <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : legResult && currentGame ? (
        <div className="surface-card rounded-3xl p-7 text-center space-y-5 animate-pop-in">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
            <CheckCircle2 className="w-4 h-4" /> Stage {step + 1} Recorded
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-zinc-300">{displayTitle(currentGame)}</h2>
            <div className="text-5xl font-display font-extrabold font-mono-tabular text-white mt-2">
              {formatRawMetric(legResult.raw_value, currentGame.unit)}
            </div>
            <div className="text-sm text-emerald-300 font-mono-tabular mt-1">
              Top {Math.max(0.1, 100 - legResult.percentile).toFixed(1)}% • Grade {legResult.rank_grade}
            </div>
          </div>

          <button
            onClick={advanceStep}
            className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-zinc-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            {step + 1 < SPRINT_ORDER.length
              ? `Next Stage: ${displayTitle(SPRINT_ORDER[step + 1])}`
              : 'Reveal Final Brain Report'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : submitting ? (
        <div className="surface-card rounded-3xl p-12 text-center text-cyan-300 font-semibold">
          Saving stage telemetry...
        </div>
      ) : (
        renderLegGame()
      )}
    </div>
  );
}
