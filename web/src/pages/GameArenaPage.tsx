import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Info } from 'lucide-react';
import { AimTrainerGame } from '../games/AimTrainerGame';
import { ChimpTestGame } from '../games/ChimpTestGame';
import { NumberMemoryGame } from '../games/NumberMemoryGame';
import { PerceptAngleGame } from '../games/PerceptAngleGame';
import { PerceptCountGame } from '../games/PerceptCountGame';
import { PerceptSplitGame } from '../games/PerceptSplitGame';
import { PerceptTempoGame } from '../games/PerceptTempoGame';
import { PerceptTrackGame } from '../games/PerceptTrackGame';
import { ReactionTimeGame, type GameCompletion } from '../games/ReactionTimeGame';
import { SequenceMemoryGame } from '../games/SequenceMemoryGame';
import { TypingSpeedGame } from '../games/TypingSpeedGame';
import { VerbalMemoryGame } from '../games/VerbalMemoryGame';
import { VisualMemoryGame } from '../games/VisualMemoryGame';
import { PILLAR_STYLES } from '../games/registry';
import { fetchDistribution, startChallenge, submitRun } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { formatRawMetric } from '../lib/scoring';
import type { DistributionReport, GameCatalogItem, SubmitRunResponse } from '../types/api';
import { BellCurveChart } from '../components/BellCurveChart';
import { ResultModal } from '../components/ResultModal';

interface GameArenaPageProps {
  game: GameCatalogItem;
  onNavigate: (path: string) => void;
  onRunRecorded: () => Promise<void>;
}

export function GameArenaPage({ game, onNavigate, onRunRecorded }: GameArenaPageProps) {
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<SubmitRunResponse | null>(null);
  const [dist, setDist] = useState<DistributionReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const challengeTokenRef = useRef<string | null>(null);

  useEffect(() => {
    setResult(null);
    setError(null);
    challengeTokenRef.current = null;
    setRunKey((k) => k + 1);
    void fetchDistribution(game.id)
      .then(setDist)
      .catch(() => {});
  }, [game.id]);

  const handleBeginRun = async () => {
    setError(null);
    const resp = await startChallenge(game.id, 'ranked');
    challengeTokenRef.current = resp.challenge_token;
  };

  const handleComplete = async (res: GameCompletion) => {
    setSubmitting(true);
    setError(null);
    try {
      let token = challengeTokenRef.current;
      if (!token) {
        const started = await startChallenge(game.id, 'ranked');
        token = started.challenge_token;
      }
      const submitted = await submitRun({
        challenge_token: token,
        game_id: game.id,
        mode: 'ranked',
        raw_value: res.rawValue,
        duration_ms: res.durationMs,
        metadata: res.metadata,
      });
      challengeTokenRef.current = null;
      setResult(submitted);
      setDist(submitted.distribution);
      soundEngine.fanfare(submitted.normalized_score >= 84);
      await onRunRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed recording run');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setResult(null);
    setError(null);
    challengeTokenRef.current = null;
    setRunKey((k) => k + 1);
  };

  const pStyle = PILLAR_STYLES[game.pillar];

  const renderGame = () => {
    switch (game.id) {
      case 'reaction_time':
        return <ReactionTimeGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'aim_trainer':
        return <AimTrainerGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'sequence_memory':
        return <SequenceMemoryGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'visual_memory':
        return <VisualMemoryGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'chimp_test':
        return <ChimpTestGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'number_memory':
        return <NumberMemoryGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'verbal_memory':
        return <VerbalMemoryGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'typing_speed':
        return <TypingSpeedGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'percept_count':
        return <PerceptCountGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'percept_track':
        return <PerceptTrackGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'percept_angle':
        return <PerceptAngleGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'percept_tempo':
        return <PerceptTempoGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
      case 'percept_split':
        return <PerceptSplitGame key={runKey} onBeginRun={handleBeginRun} onComplete={handleComplete} />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="p-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-2xl text-white">{game.name}</h1>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${pStyle.color}`}
              >
                {pStyle.label}
              </span>
            </div>
            <p className="text-xs text-slate-400">{game.tagline}</p>
          </div>
        </div>

        <div className="text-right text-xs">
          <div className="text-slate-400">Personal Best</div>
          <div className="font-mono-tabular font-bold text-emerald-300 text-sm">
            {game.personal_best
              ? formatRawMetric(game.personal_best.best_raw_value, game.unit)
              : 'Not Set'}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-sm text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={handleRetry}
            className="px-3 py-1 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {submitting ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-cyan-300 font-semibold">
          Validating telemetry &amp; computing global percentile...
        </div>
      ) : result ? (
        <ResultModal
          game={game}
          result={result}
          onRetry={handleRetry}
          onBackHome={() => onNavigate('/')}
        />
      ) : (
        renderGame()
      )}

      {!result && dist && (
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <Info className="w-3.5 h-3.5 text-cyan-400" /> Global Population Benchmark Curve
            </span>
            <span className="font-mono-tabular">
              Median {dist.median} {game.unit} • {dist.real_runs.toLocaleString()} live runs
            </span>
          </div>
          <BellCurveChart
            distribution={dist}
            userValue={game.personal_best?.best_raw_value}
          />
        </div>
      )}
    </div>
  );
}
