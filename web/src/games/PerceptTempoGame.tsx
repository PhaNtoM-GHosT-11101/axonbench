import { useCallback, useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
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
}

function generateTempoSpec(): TempoSpec {
  return {
    bpm: Math.floor(78 + Math.random() * 64),
    cue_beats: 4,
    blind_beats: 4,
  };
}

export function PerceptTempoGame({ dailySpec, onDailyAnswer, onBeginRun, onComplete }: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'cue' | 'tap' | 'reveal'>(isDaily ? 'cue' : 'idle');
  const [spec, setSpec] = useState<TempoSpec>(() => dailySpec ?? generateTempoSpec());
  const [cuePulse, setCuePulse] = useState(0);
  const [tapTimestamps, setTapTimestamps] = useState<number[]>([]);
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
      runStartRef.current = performance.now();
      runCueSequence(dailySpec);
    }
    return () => clearTimers();
  }, [dailySpec, runCueSequence]);

  const startStandalone = async () => {
    soundEngine.tick(720);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const next = generateTempoSpec();
    setSpec(next);
    setScore(null);
    runCueSequence(next);
  };

  const registerTap = useCallback(() => {
    if (phase !== 'tap') return;
    const now = performance.now();
    soundEngine.tick(840, 0.08, 0.045);

    const next = [...tapTimestamps, now];
    setTapTimestamps(next);

    // Need (blind_beats + 1) taps to yield `blind_beats` intervals, or 4 taps => 3 intervals
    const neededTaps = spec.blind_beats + 1;
    if (next.length >= neededTaps) {
      const intervals: number[] = [];
      for (let i = 1; i < next.length; i++) {
        intervals.push(Math.round((next[i] - next[i - 1]) * 10) / 10);
      }
      const targetPeriod = 60_000 / spec.bpm;
      const pts = scorePerceptTempo(intervals, targetPeriod);
      setScore(pts);
      soundEngine.fanfare(pts >= 85);

      if (isDaily && onDailyAnswer) {
        onDailyAnswer(intervals);
        return;
      }

      setPhase('reveal');
      const durationMs = Math.max(2600, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { bpm: spec.bpm, target_period_ms: Math.round(targetPeriod), intervals },
        });
      }, 1500);
    }
  }, [phase, tapTimestamps, spec, isDaily, onDailyAnswer, onComplete]);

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

  const neededTaps = spec.blind_beats + 1;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-8 min-h-[380px] flex flex-col items-center justify-center">
        {phase === 'idle' && (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Radio className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Pulse Metronome (Tempo)</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Feel 4 reference beats, then continue tapping the exact steady beat in silence for{' '}
              <span className="text-emerald-300 font-semibold">{neededTaps} taps</span>.
            </p>
            <button
              type="button"
              onClick={() => void startStandalone()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Metronome
            </button>
          </div>
        )}

        {phase === 'cue' && (
          <div className="text-center space-y-5">
            <div className="text-xs uppercase tracking-widest text-cyan-400 font-semibold">
              Lock Into Rhythm ({spec.bpm} BPM)
            </div>
            <div className="flex items-center justify-center gap-4">
              {Array.from({ length: spec.cue_beats }).map((_, idx) => (
                <div
                  key={idx}
                  className={`w-12 h-12 rounded-full border-2 transition-transform duration-150 flex items-center justify-center font-mono-tabular font-bold ${
                    cuePulse === idx + 1
                      ? 'bg-cyan-300 border-white text-slate-950 scale-115 shadow-[0_0_25px_rgba(0,240,255,0.8)]'
                      : cuePulse > idx + 1
                      ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200'
                      : 'bg-white/[0.04] border-white/15 text-slate-500'
                  }`}
                >
                  {idx + 1}
                </div>
              ))}
            </div>
            <p className="text-sm text-slate-400">Wait for silent phase...</p>
          </div>
        )}

        {phase === 'tap' && (
          <div className="text-center space-y-6 w-full max-w-md">
            <div className="text-sm text-emerald-300 font-semibold">
              Silent Continuation — Tap {tapTimestamps.length} / {neededTaps}
            </div>
            <button
              type="button"
              onPointerDown={registerTap}
              className="w-44 h-44 mx-auto rounded-full bg-gradient-to-br from-emerald-400/25 to-cyan-400/20 border-2 border-emerald-400 hover:bg-emerald-400/30 active:scale-95 transition flex flex-col items-center justify-center cursor-pointer select-none shadow-[0_0_40px_rgba(16,244,139,0.2)]"
            >
              <span className="font-display font-bold text-2xl text-white">TAP</span>
              <span className="text-xs text-slate-300 mt-1">Click or Space</span>
            </button>
            <div className="flex justify-center gap-2">
              {Array.from({ length: neededTaps }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-3 h-3 rounded-full ${
                    idx < tapTimestamps.length ? 'bg-emerald-400' : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {phase === 'reveal' && score !== null && (
          <div className="text-center space-y-2">
            <div className="text-3xl font-display font-bold text-emerald-300 font-mono-tabular">
              {score.toFixed(1)} pts
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular">
              Target Beat Interval: {Math.round(60_000 / spec.bpm)} ms ({spec.bpm} BPM)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
