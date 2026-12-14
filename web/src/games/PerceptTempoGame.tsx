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

function generateTempoSpec(): TempoSpec {
  return {
    bpm: Math.floor(78 + Math.random() * 64),
    cue_beats: 4,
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
    const next = generateTempoSpec();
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
    <div className="rounded-3xl arena-stage p-6 sm:p-9 min-h-[410px] flex flex-col items-center justify-center">
      {phase === 'idle' && (
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
            <Radio className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-white">Pulse Radar</h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
              Absorb 4 sonic sonar pulses, then continue tapping the exact steady beat silently for {neededTaps} taps.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-7 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-bold text-sm shadow-lg shadow-emerald-500/25 cursor-pointer hover:brightness-105"
          >
            Start Metronome
          </button>
        </div>
      )}

      {phase === 'cue' && (
        <div className="text-center space-y-7">
          <div className="text-xs uppercase tracking-[0.22em] text-cyan-300 font-semibold">
            Locking Tempo • {spec.bpm} BPM
          </div>

          <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
            {cuePulse > 0 && (
              <span
                key={cuePulse}
                className="absolute inset-0 rounded-full border-2 border-cyan-300/80 animate-ping"
              />
            )}
            <div className="w-28 h-28 rounded-full bg-cyan-500/20 border-2 border-cyan-300 flex items-center justify-center font-display font-extrabold text-4xl text-white shadow-[0_0_40px_rgba(6,229,255,0.3)]">
              {cuePulse || '·'}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            {Array.from({ length: spec.cue_beats }).map((_, idx) => (
              <span
                key={idx}
                className={`w-3 h-3 rounded-full transition ${
                  cuePulse > idx ? 'bg-cyan-300 shadow-[0_0_8px_#06E5FF]' : 'bg-white/15'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {phase === 'tap' && (
        <div className="text-center space-y-6 w-full max-w-md">
          <div className="text-xs uppercase tracking-[0.22em] text-emerald-300 font-semibold">
            Silent Continuation • Tap {tapTimestamps.length} / {neededTaps}
          </div>

          <div className="relative flex items-center justify-center">
            {tapPing > 0 && (
              <span
                key={tapPing}
                className="pointer-events-none absolute w-44 h-44 rounded-full border-2 border-emerald-400/75 animate-ping"
              />
            )}
            <button
              type="button"
              onPointerDown={registerTap}
              className="relative w-44 h-44 rounded-full bg-gradient-to-br from-emerald-400/25 to-cyan-400/15 border-2 border-emerald-400 hover:bg-emerald-400/30 active:scale-92 transition flex flex-col items-center justify-center cursor-pointer select-none shadow-[0_0_50px_rgba(0,229,155,0.22)]"
            >
              <span className="font-display font-extrabold text-3xl text-white tracking-tight">TAP</span>
              <span className="text-xs text-emerald-200/80 mt-1">Click or Space</span>
            </button>
          </div>

          <div className="flex justify-center gap-2.5">
            {Array.from({ length: neededTaps }).map((_, idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition ${
                  idx < tapTimestamps.length ? 'bg-emerald-400 scale-110' : 'bg-white/15'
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
              <span className="text-zinc-400 text-xs block">Your Avg Beat</span>
              <span className="text-amber-300 font-bold text-2xl">{avgTap} ms</span>
            </div>
            <div>
              <span className="text-zinc-400 text-xs block">True Beat</span>
              <span className="text-emerald-300 font-bold text-2xl">{targetPeriod} ms</span>
            </div>
            <div>
              <span className="text-zinc-400 text-xs block">Precision</span>
              <span className="text-white font-extrabold text-2xl">{score.toFixed(1)} pts</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {intervals.map((ms, i) => (
              <span
                key={i}
                className="px-3 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-mono-tabular text-zinc-300"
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
              className="px-7 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              {dailyFinalStep ? 'Finish Gauntlet' : 'Next Round'} <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
