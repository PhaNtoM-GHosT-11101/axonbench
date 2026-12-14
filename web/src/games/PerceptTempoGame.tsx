import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Radio } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { scorePerceptTempo } from '../lib/scoring';
import type { GameCompletion } from './ReactionTimeGame';

interface TempoSpec {
  bpm: number;
  cue_beats: number;
  blind_beats: number;
}

interface Props {
  dailySpec?: TempoSpec;
  onDailyAnswer?: (tapIntervalsMs: number[]) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateTempoSpec(diff: Difficulty = 'normal'): TempoSpec {
  return {
    bpm: Math.floor((diff === 'extreme' ? 92 : 78) + Math.random() * 64),
    cue_beats: diff === 'extreme' ? 2 : diff === 'hard' ? 3 : 4,
    blind_beats: 4,
  };
}

export function PerceptTempoGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'cue' | 'tap' | 'reveal'>(isDaily ? 'cue' : 'idle');
  const [spec, setSpec] = useState<TempoSpec>(() => dailySpec ?? generateTempoSpec());
  const [cuePulse, setCuePulse] = useState(0);
  const [tapTimestamps, setTapTimestamps] = useState<number[]>([]);
  const [intervals, setIntervals] = useState<number[]>([]);
  const [tapPing, setTapPing] = useState<number>(0);
  const [score, setScore] = useState<number | null>(null);

  const runStartRef = useRef<number>(performance.now());
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const runCueSequence = useCallback((tempo: TempoSpec) => {
    clearTimers();
    setPhase('cue');
    setCuePulse(0);
    setTapTimestamps([]);
    setIntervals([]);
    const periodMs = 60_000 / tempo.bpm;

    for (let i = 0; i < tempo.cue_beats; i++) {
      timersRef.current.push(
        window.setTimeout(() => {
          setCuePulse(i + 1);
          soundEngine.metronomeBeat(i === 0);
        }, 300 + i * periodMs)
      );
    }

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('tap');
      }, 300 + tempo.cue_beats * periodMs)
    );
  }, []);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setScore(null);
      runStartRef.current = performance.now();
      runCueSequence(dailySpec);
    }
    return () => clearTimers();
  }, [dailySpec, runCueSequence]);

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const next = generateTempoSpec(difficulty);
    setSpec(next);
    setScore(null);
    runCueSequence(next);
  };

  const neededTaps = spec.blind_beats + 1;

  const registerTap = useCallback(() => {
    if (phase !== 'tap') return;
    const now = performance.now();
    soundEngine.tick(860, 0.085, 0.045);
    setTapPing((n) => n + 1);

    const next = [...tapTimestamps, now];
    setTapTimestamps(next);

    if (next.length >= neededTaps) {
      const nextIntervals: number[] = [];
      for (let i = 1; i < next.length; i++) {
        nextIntervals.push(Math.round((next[i] - next[i - 1]) * 10) / 10);
      }
      setIntervals(nextIntervals);
      const targetPeriod = 60_000 / spec.bpm;
      const pts = scorePerceptTempo(nextIntervals, targetPeriod);
      setScore(pts);
      soundEngine.fanfare(pts >= 85);
      setPhase('reveal');

      if (!isDaily) {
        const durationMs = Math.max(2600, Math.round(performance.now() - runStartRef.current));
        window.setTimeout(() => {
          onComplete?.({
            rawValue: pts,
            durationMs,
            metadata: { bpm: spec.bpm, target_period_ms: Math.round(targetPeriod), intervals: nextIntervals },
          });
        }, 1650);
      }
    }
  }, [phase, tapTimestamps, neededTaps, spec, isDaily, onComplete]);

  useEffect(() => {
    if (phase !== 'tap') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        registerTap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, registerTap]);

  const targetPeriod = Math.round(60_000 / spec.bpm);
  const avgTap =
    intervals.length > 0
      ? Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length)
      : 0;

  return (
    <div className="rounded-3xl arena-stage p-6 sm:p-9 min-h-[420px] flex flex-col items-center justify-center animate-stage-enter">
      {phase === 'idle' && (
        <div className="text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2E5BFF] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] -rotate-3 flex items-center justify-center text-[#FFF6E5]">
            <Radio className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Beat Tempo</h3>
            <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
              Catch the audible reference pulse, then keep tapping the exact steady beat in silence.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-4 py-1.5 rounded-xl text-xs font-display font-extrabold uppercase border-2 cursor-pointer transition ${
                  difficulty === d
                    ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                    : 'bg-[#221E18] border-[#FFF6E5]/15 text-[#FFF6E5]/70 hover:text-[#FFF6E5]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-8 py-3 btn-primary text-sm cursor-pointer"
          >
            Start Metronome
          </button>
        </div>
      )}

      {phase === 'cue' && (
        <div className="text-center space-y-7">
          <div className="text-xs uppercase tracking-[0.22em] text-[#D9FF00] font-mono-tabular font-extrabold">
            Locking Tempo • {spec.bpm} BPM
          </div>

          <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
            {cuePulse > 0 && (
              <span
                key={cuePulse}
                className="absolute inset-0 rounded-full border-[3px] border-[#D9FF00] animate-ping"
              />
            )}
            <div className="w-30 h-30 rounded-full bg-[#D9FF00] border-[3px] border-[#0E0D0B] shadow-[5px_5px_0px_#FF73E6] flex items-center justify-center font-display font-extrabold text-4xl text-[#0E0D0B]">
              {cuePulse || '·'}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            {Array.from({ length: spec.cue_beats }).map((_, idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 border-[#0E0D0B] transition ${
                  cuePulse > idx ? 'bg-[#D9FF00]' : 'bg-[#FFF6E5]/20'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {phase === 'tap' && (
        <div className="text-center space-y-6 w-full max-w-md">
          <div className="text-xs uppercase tracking-[0.22em] text-[#3DFFAE] font-mono-tabular font-extrabold">
            Silent Continuation • Tap {tapTimestamps.length} / {neededTaps}
          </div>

          <div className="relative flex items-center justify-center">
            {tapPing > 0 && (
              <span
                key={tapPing}
                className="pointer-events-none absolute w-44 h-44 rounded-full border-[3px] border-[#3DFFAE] animate-ping"
              />
            )}
            <button
              type="button"
              onPointerDown={registerTap}
              className="relative w-44 h-44 rounded-full bg-[#3DFFAE] border-[3px] border-[#0E0D0B] shadow-[6px_6px_0px_#D9FF00] hover:bg-[#D9FF00] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0px_#0E0D0B] transition flex flex-col items-center justify-center cursor-pointer select-none"
            >
              <span className="font-display font-extrabold text-4xl text-[#0E0D0B] tracking-tight">TAP</span>
              <span className="text-xs font-bold text-[#0E0D0B]/75 mt-1">Click or Space</span>
            </button>
          </div>

          <div className="flex justify-center gap-2.5">
            {Array.from({ length: neededTaps }).map((_, idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 border-[#0E0D0B] transition ${
                  idx < tapTimestamps.length ? 'bg-[#3DFFAE] scale-110' : 'bg-[#FFF6E5]/20'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {phase === 'reveal' && score !== null && (
        <div className="w-full max-w-lg space-y-6 animate-pop-in text-center">
          <div className="flex items-center justify-center gap-6 font-mono-tabular">
            <div>
              <span className="text-[#FFF6E5]/60 text-xs block">Your Avg Beat</span>
              <span className="text-[#FF73E6] font-extrabold text-2xl">{avgTap} ms</span>
            </div>
            <div>
              <span className="text-[#FFF6E5]/60 text-xs block">True Beat</span>
              <span className="text-[#3DFFAE] font-extrabold text-2xl">{targetPeriod} ms</span>
            </div>
            <div>
              <span className="text-[#FFF6E5]/60 text-xs block">Precision</span>
              <span className="text-[#D9FF00] font-extrabold text-2xl">{score.toFixed(1)} pts</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {intervals.map((ms, i) => (
              <span
                key={i}
                className="px-3 py-1 rounded-xl bg-[#0E0D0B] border-2 border-[#FFF6E5]/20 text-xs font-mono-tabular font-bold text-[#FFF6E5]"
              >
                Beat {i + 1}: {Math.round(ms)}ms ({ms >= targetPeriod ? '+' : ''}
                {Math.round(ms - targetPeriod)})
              </span>
            ))}
          </div>

          {isDaily && onDailyAnswer && (
            <button
              type="button"
              onClick={() => onDailyAnswer(intervals)}
              className="px-7 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              {dailyFinalStep ? 'Finish Daily' : 'Next Round'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
