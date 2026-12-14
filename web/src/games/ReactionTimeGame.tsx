import { useCallback, useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { soundEngine } from '../lib/audio';

export interface GameCompletion {
  rawValue: number;
  durationMs: number;
  metadata?: Record<string, unknown>;
}

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

type Phase = 'idle' | 'waiting' | 'ready' | 'too_soon' | 'trial_done';

const TOTAL_TRIALS = 5;

export function ReactionTimeGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [trials, setTrials] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [falseStarts, setFalseStarts] = useState(0);

  const timerRef = useRef<number | null>(null);
  const goTimeRef = useRef<number>(0);
  const runStartRef = useRef<number>(0);

  const clearWait = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearWait(), []);

  const scheduleNextTrial = useCallback(() => {
    clearWait();
    setPhase('waiting');
    const delay = 1400 + Math.random() * 2800;
    timerRef.current = window.setTimeout(() => {
      requestAnimationFrame(() => {
        goTimeRef.current = performance.now();
        soundEngine.flashGo();
        setPhase('ready');
      });
    }, delay);
  }, []);

  const startTest = async () => {
    soundEngine.tick(720);
    setTrials([]);
    setLastMs(null);
    setFalseStarts(0);
    runStartRef.current = performance.now();
    await onBeginRun();
    scheduleNextTrial();
  };

  const handleAction = useCallback(() => {
    if (phase === 'idle') {
      void startTest();
      return;
    }
    if (phase === 'waiting') {
      clearWait();
      soundEngine.error();
      setFalseStarts((f) => f + 1);
      setPhase('too_soon');
      return;
    }
    if (phase === 'too_soon' || phase === 'trial_done') {
      scheduleNextTrial();
      return;
    }
    if (phase === 'ready') {
      const elapsed = Math.max(95, performance.now() - goTimeRef.current);
      soundEngine.hit(trials.length + 1);
      const nextTrials = [...trials, elapsed];
      setTrials(nextTrials);
      setLastMs(elapsed);

      if (nextTrials.length >= TOTAL_TRIALS) {
        const mean = nextTrials.reduce((a, b) => a + b, 0) / nextTrials.length;
        const durationMs = Math.max(4200, Math.round(performance.now() - runStartRef.current));
        onComplete({
          rawValue: Math.round(mean * 10) / 10,
          durationMs,
          metadata: {
            trials: nextTrials.map((t) => Math.round(t)),
            false_starts: falseStarts,
          },
        });
      } else {
        setPhase('trial_done');
      }
    }
  }, [phase, trials, falseStarts, scheduleNextTrial, onComplete]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAction]);

  const bgClass =
    phase === 'ready'
      ? 'bg-emerald-500/95 border-emerald-300 shadow-[0_0_80px_rgba(16,244,139,0.4)]'
      : phase === 'waiting'
      ? 'bg-rose-600/85 border-rose-400/50'
      : phase === 'too_soon'
      ? 'bg-amber-500/85 border-amber-300'
      : 'bg-[#0D1322] border-white/10 hover:border-cyan-400/40';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Trial <span className="font-mono-tabular text-white font-bold">{Math.min(trials.length + 1, TOTAL_TRIALS)}</span> / {TOTAL_TRIALS}
        </span>
        <div className="flex items-center gap-2">
          {trials.map((t, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono-tabular text-cyan-300"
            >
              {Math.round(t)}ms
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        onPointerDown={handleAction}
        className={`w-full h-[380px] rounded-2xl border-2 transition-colors duration-75 flex flex-col items-center justify-center p-6 select-none cursor-pointer ${bgClass}`}
      >
        {phase === 'idle' && (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Zap className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Hyper-Reflex Protocol</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              When the arena flashes <span className="text-emerald-400 font-semibold">emerald green</span>, click or press{' '}
              <kbd className="px-2 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">Space</kbd> immediately.
            </p>
            <span className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm">
              Click or Press Space to Start
            </span>
          </div>
        )}

        {phase === 'waiting' && (
          <div className="text-center space-y-2">
            <div className="text-4xl font-display font-bold text-white tracking-tight">Hold Steady...</div>
            <p className="text-sm text-rose-100/90">Wait for green signal. Do not anticipate.</p>
          </div>
        )}

        {phase === 'ready' && (
          <div className="text-center space-y-1">
            <div className="text-5xl sm:text-6xl font-display font-extrabold text-slate-950 tracking-tight">
              CLICK NOW!
            </div>
          </div>
        )}

        {phase === 'too_soon' && (
          <div className="text-center space-y-2 text-slate-950">
            <div className="text-3xl font-display font-bold">Too Soon!</div>
            <p className="text-sm font-medium">False start detected. Click to retry this trial.</p>
          </div>
        )}

        {phase === 'trial_done' && lastMs !== null && (
          <div className="text-center space-y-2">
            <div className="text-5xl font-display font-bold font-mono-tabular text-cyan-300">
              {Math.round(lastMs)} ms
            </div>
            <p className="text-sm text-slate-300">Click or press Space for next trial</p>
          </div>
        )}
      </button>
    </div>
  );
}
