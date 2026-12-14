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
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#FFF6E5] text-[#0E0D0B] border-[2.5px] border-[#0E0D0B] shadow-[5px_5px_0px_#D9FF00]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="w-10 h-10 rounded-xl bg-white border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] hover:bg-[#D9FF00] flex items-center justify-center text-[#0E0D0B] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-xl text-[#0E0D0B] tracking-tight">
                {meta.plainTitle}
              </h1>
              <span className={`text-[10px] font-mono-tabular font-bold uppercase tracking-widest px-2 py-0.5 rounded-md ${meta.badgeClass}`}>
                {meta.codename}
              </span>
            </div>
            <p className="text-xs font-medium text-[#0E0D0B]/75 mt-0.5">{meta.howToPlay}</p>
          </div>
        </div>

        <div className="text-right text-xs font-mono-tabular px-3 py-1.5 rounded-xl bg-[#0E0D0B] text-[#FFF6E5] border-2 border-[#0E0D0B]">
          <div className="text-[10px] uppercase tracking-wider text-[#FFF6E5]/60 font-bold">
            {game.personal_best ? 'Personal Best' : 'Global Median'}
          </div>
          <div className="font-extrabold text-[#D9FF00] text-sm">
            {game.personal_best
              ? formatRawMetric(game.personal_best.best_raw_value, game.unit)
              : dist
              ? `${dist.median} ${game.unit}`
              : '—'}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-[#FF4D2E] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#0E0D0B] text-xs font-mono-tabular font-bold text-[#FFF6E5] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            onClick={handleRetry}
            className="px-3 py-1 rounded-xl bg-[#FFF6E5] text-[#0E0D0B] border-2 border-[#0E0D0B] font-extrabold cursor-pointer shrink-0"
          >
            Reset
          </button>
        </div>
      )}

      {submitting ? (
        <div className="arena-stage rounded-3xl p-12 text-center font-mono-tabular text-xs font-bold text-[#D9FF00]">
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
              style={active ? { backgroundColor: m.bgHex, color: m.inkText ? '#0E0D0B' : '#FFF6E5' } : undefined}
              className={`px-3 py-1.5 rounded-xl font-mono-tabular text-xs font-extrabold border-2 transition cursor-pointer ${
                active
                  ? 'border-[#0E0D0B] shadow-[3px_3px_0px_#D9FF00]'
                  : 'bg-[#171512] border-[#FFF6E5]/25 text-[#FFF6E5]/80 hover:border-[#FFF6E5]'
              }`}
            >
              {displayTitle(item)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
