import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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
import { DISCIPLINE_META, displayTitle } from '../games/registry';
import { fetchDistribution, startChallenge, submitRun } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { formatRawMetric } from '../lib/scoring';
import type { DistributionReport, GameCatalogItem, SubmitRunResponse } from '../types/api';
import { ResultModal } from '../components/ResultModal';

interface GameArenaPageProps {
  game: GameCatalogItem;
  allGames: GameCatalogItem[];
  onNavigate: (path: string) => void;
  onRunRecorded: () => Promise<void>;
}

export function GameArenaPage({ game, allGames, onNavigate, onRunRecorded }: GameArenaPageProps) {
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

  const meta = DISCIPLINE_META[game.id];
  const currentIdx = allGames.findIndex((g) => g.id === game.id);
  const nextGame = allGames.length > 1 ? allGames[(currentIdx + 1) % allGames.length] : null;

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
    <div className="max-w-3xl mx-auto space-y-5 animate-stage-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="p-2 rounded-xl border border-white/[0.12] hover:border-white/35 text-zinc-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono-tabular font-bold text-lg text-white">{meta.plainTitle}</h1>
              <span className={`text-[10px] font-mono-tabular uppercase tracking-widest px-1.5 py-0.5 rounded-[2px] border ${meta.badgeClass}`}>
                {meta.codename}
              </span>
            </div>
            <p className="text-xs text-zinc-400">{meta.howToPlay}</p>
          </div>
        </div>

        <div className="text-right text-xs font-mono-tabular">
          <div className="text-zinc-500">{game.personal_best ? 'Personal Best' : 'Global Median'}</div>
          <div className="font-bold text-[#28DCFF] text-sm">
            {game.personal_best
              ? formatRawMetric(game.personal_best.best_raw_value, game.unit)
              : dist
              ? `${dist.median} ${game.unit}`
              : '—'}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-[3px] bg-rose-500/15 border border-rose-500/40 text-xs font-mono-tabular text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={handleRetry}
            className="px-3 py-1 rounded-[2px] bg-rose-500 text-white font-bold cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {submitting ? (
        <div className="surface-card rounded-[4px] p-12 text-center font-mono-tabular text-xs text-[#28DCFF]">
          Recording verified telemetry...
        </div>
      ) : result ? (
        <ResultModal
          game={game}
          result={result}
          onRetry={handleRetry}
          onNextGame={nextGame ? () => onNavigate(`/play/${nextGame.slug}`) : undefined}
          nextGameLabel={nextGame ? `Next: ${displayTitle(nextGame)}` : undefined}
        />
      ) : (
        renderGame()
      )}

      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        {allGames.map((item) => {
          const m = DISCIPLINE_META[item.id];
          const active = item.id === game.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(`/play/${item.slug}`)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#00E5FF] to-[#18FFB2] border-transparent text-zinc-950 shadow-sm'
                  : 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:border-white/30 hover:text-white'
              }`}
              style={active ? undefined : { borderColor: `${m.accentHex}33` }}
            >
              {displayTitle(item)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
