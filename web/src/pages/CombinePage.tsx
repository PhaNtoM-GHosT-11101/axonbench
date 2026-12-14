import { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { RadarChart } from '../components/RadarChart';
import { AimTrainerGame } from '../games/AimTrainerGame';
import { ChimpTestGame } from '../games/ChimpTestGame';
import { NumberMemoryGame } from '../games/NumberMemoryGame';
import { ReactionTimeGame, type GameCompletion } from '../games/ReactionTimeGame';
import { TypingSpeedGame } from '../games/TypingSpeedGame';
import { displayTitle } from '../games/registry';
import { startChallenge, submitRun } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { launchConfetti } from '../lib/fx';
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
      if (step + 1 >= SPRINT_ORDER.length) launchConfetti();
      setLegResult(submitted);
      setAllResults((prev) => [...prev, submitted]);
      await onRunRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed saving combine leg');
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
    <div className="max-w-3xl mx-auto space-y-5 animate-stage-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#FFF6E5] text-[#0E0D0B] border-[2.5px] border-[#0E0D0B] shadow-[5px_5px_0px_#2E5BFF]">
        <div>
          <div className="font-display font-extrabold text-lg text-[#0E0D0B] uppercase tracking-tight">
            HUMAN BENCHMARK COMBINE
          </div>
          <div className="font-mono-tabular text-xs text-[#0E0D0B]/70">
            5-Stage Cognitive Gauntlet
          </div>
        </div>
        <span className="px-3 py-1 rounded-xl bg-[#2E5BFF] text-[#FFF6E5] border-2 border-[#0E0D0B] font-mono-tabular text-xs font-extrabold">
          Stage {Math.min(allResults.length + (legResult ? 0 : 1), SPRINT_ORDER.length)} / {SPRINT_ORDER.length}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {SPRINT_ORDER.map((gid, idx) => {
          const done = idx < allResults.length && (!legResult || idx < step);
          const active = idx === step && !finished;
          return (
            <div
              key={gid}
              className={`py-2 px-2 border-2 rounded-xl text-center font-mono-tabular text-[11px] font-extrabold truncate transition ${
                done
                  ? 'bg-[#3DFFAE] border-[#0E0D0B] text-[#0E0D0B]'
                  : active
                  ? 'bg-[#D9FF00] border-[#0E0D0B] text-[#0E0D0B] shadow-[3px_3px_0px_#FF4D2E]'
                  : 'bg-[#181612] border-[#FFF6E5]/15 text-[#FFF6E5]/55'
              }`}
            >
              {idx + 1}. {displayTitle(gid).split(' ')[0]}
            </div>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-[#FF4D2E] border-2 border-[#0E0D0B] text-xs font-mono-tabular font-bold text-[#FFF6E5]">
          {error}
        </div>
      )}

      {finished && finalNeuro ? (
        <div className="rounded-3xl p-6 sm:p-8 space-y-6 animate-pop-in bg-[#181612] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#D9FF00]">
          <div className="grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="inline-block px-2.5 py-0.5 rounded-full bg-[#3DFFAE] text-[#0E0D0B] border-2 border-[#0E0D0B] font-mono-tabular text-[11px] font-extrabold uppercase tracking-widest">
                Combine Complete
              </div>
              <div>
                <div className="text-5xl font-display font-extrabold font-mono-tabular text-[#D9FF00]">
                  {sprintMean.toFixed(1)}
                  <span className="text-sm text-[#FFF6E5]/60 font-normal"> / 100</span>
                </div>
                <div className="text-xs font-mono-tabular text-[#FFF6E5]/85 mt-1">
                  Neuro-Index: <span className="text-[#3DFFAE] font-extrabold">{finalNeuro.neuro_index}</span> ({finalNeuro.tier})
                </div>
              </div>

              <div className="space-y-2">
                {allResults.map((r) => {
                  const g = games.find((item) => item.id === r.game_id);
                  return (
                    <div
                      key={r.run_id}
                      className="flex items-center justify-between px-3.5 py-2.5 border-2 border-[#0E0D0B] bg-[#FFF6E5] text-[#0E0D0B] rounded-xl text-xs font-mono-tabular"
                    >
                      <span className="font-display font-bold">{displayTitle(r.game_id)}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-[#0E0D0B]/70">
                          {g ? formatRawMetric(r.raw_value, g.unit) : r.raw_value}
                        </span>
                        <span className={`px-2 py-0.5 border-2 rounded-md font-extrabold ${rankColor(r.rank_grade)}`}>
                          {r.rank_grade}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-5">
              <RadarChart pillars={finalNeuro.pillars} size={250} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              onClick={restartSprint}
              className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Run Again
            </button>
            <button
              onClick={() => onNavigate('/profile')}
              className="px-5 py-2.5 btn-outline text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              Profile <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : legResult && currentGame ? (
        <div className="rounded-3xl p-8 text-center space-y-5 animate-pop-in bg-[#FFF6E5] text-[#0E0D0B] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#3DFFAE]">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3DFFAE] border-2 border-[#0E0D0B] font-mono-tabular text-xs font-extrabold uppercase tracking-wider text-[#0E0D0B]">
            <CheckCircle2 className="w-4 h-4" /> Stage {step + 1} Recorded
          </div>
          <div>
            <h2 className="font-display font-bold text-sm text-[#0E0D0B]/70">{displayTitle(currentGame)}</h2>
            <div className="text-5xl font-display font-extrabold font-mono-tabular text-[#0E0D0B] mt-2">
              {formatRawMetric(legResult.raw_value, currentGame.unit)}
            </div>
            <div className="text-xs font-mono-tabular font-bold text-[#2E5BFF] mt-1">
              Top {Math.max(0.1, 100 - legResult.percentile).toFixed(1)}% · Grade {legResult.rank_grade}
            </div>
          </div>

          <button
            onClick={advanceStep}
            className="px-7 py-3 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {step + 1 < SPRINT_ORDER.length
              ? `Next: ${displayTitle(SPRINT_ORDER[step + 1])}`
              : 'View Final Report'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : submitting ? (
        <div className="arena-stage rounded-3xl p-12 text-center font-mono-tabular text-xs font-bold text-[#D9FF00]">
          Recording telemetry...
        </div>
      ) : (
        renderLegGame()
      )}
    </div>
  );
}
