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

type Phase = 'idle' | 'charging' | 'go' | 'false_start' | 'split';

const TOTAL_TRIALS = 5;

function speedTag(ms: number): { label: string; color: string } {
  if (ms < 165) return { label: 'GODLIKE', color: 'text-cyan-300' };
  if (ms < 195) return { label: 'LIGHTNING', color: 'text-emerald-300' };
  if (ms < 235) return { label: 'SHARP', color: 'text-sky-300' };
  if (ms < 285) return { label: 'SOLID', color: 'text-amber-300' };
  return { label: 'WARMING UP', color: 'text-zinc-400' };
}

export function ReactionTimeGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [gantryLights, setGantryLights] = useState(0);
  const [trials, setTrials] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [falseStarts, setFalseStarts] = useState(0);
  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);

  const timersRef = useRef<number[]>([]);
  const goTimeRef = useRef<number>(0);
  const runStartRef = useRef<number>(0);
  const stageRef = useRef<HTMLButtonElement>(null);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearAllTimers(), []);

  const launchTrial = useCallback(() => {
    clearAllTimers();
    setPhase('charging');
    setGantryLights(0);

    // 5-light F1 charge cadence + random hold before flash
    const stepMs = 240;
    for (let i = 1; i <= 5; i++) {
      timersRef.current.push(
        window.setTimeout(() => {
          setGantryLights(i);
          soundEngine.gantryLight(i);
        }, i * stepMs)
      );
    }

    const randomHoldMs = 750 + Math.random() * 2100;
    timersRef.current.push(
      window.setTimeout(() => {
        requestAnimationFrame(() => {
          goTimeRef.current = performance.now();
          soundEngine.goSnap();
          setPhase('go');
        });
      }, 5 * stepMs + randomHoldMs)
    );
  }, []);

  const startRun = async () => {
    soundEngine.tick(760);
    setTrials([]);
    setLastMs(null);
    setFalseStarts(0);
    runStartRef.current = performance.now();
    await onBeginRun();
    launchTrial();
  };

  const triggerRipple = (e?: React.PointerEvent<HTMLButtonElement>) => {
    if (!stageRef.current || !e) return;
    const rect = stageRef.current.getBoundingClientRect();
    setRipple({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      key: Date.now(),
    });
  };

  const handleAction = useCallback(
    (e?: React.PointerEvent<HTMLButtonElement>) => {
      if (phase === 'idle') {
        void startRun();
        return;
      }
      if (phase === 'charging') {
        clearAllTimers();
        soundEngine.error();
        setFalseStarts((f) => f + 1);
        setPhase('false_start');
        return;
      }
      if (phase === 'false_start' || phase === 'split') {
        launchTrial();
        return;
      }
      if (phase === 'go') {
        const ms = Math.max(95, performance.now() - goTimeRef.current);
        triggerRipple(e);
        soundEngine.hit(trials.length + 1);
        const nextTrials = [...trials, ms];
        setTrials(nextTrials);
        setLastMs(ms);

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
          setPhase('split');
        }
      }
    },
    [phase, trials, falseStarts, launchTrial, onComplete]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleAction();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAction]);

  const runningAvg =
    trials.length > 0 ? Math.round(trials.reduce((a, b) => a + b, 0) / trials.length) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2">
          {Array.from({ length: TOTAL_TRIALS }).map((_, idx) => {
            const val = trials[idx];
            return (
              <div
                key={idx}
                className={`px-3 py-1 rounded-lg border text-xs font-mono-tabular transition-all ${
                  val !== undefined
                    ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200 font-bold'
                    : idx === trials.length && phase !== 'idle'
                    ? 'bg-white/[0.08] border-white/25 text-white'
                    : 'bg-white/[0.02] border-white/[0.06] text-zinc-500'
                }`}
              >
                {val !== undefined ? `${Math.round(val)}ms` : `T${idx + 1}`}
              </div>
            );
          })}
        </div>

        <div className="text-xs text-zinc-400 font-mono-tabular">
          {runningAvg !== null ? (
            <>
              Live Avg: <span className="text-cyan-300 font-bold">{runningAvg} ms</span>
            </>
          ) : (
            'Click or Press Space'
          )}
        </div>
      </div>

      <button
        ref={stageRef}
        type="button"
        onPointerDown={(e) => handleAction(e)}
        className={`relative w-full h-[410px] rounded-3xl overflow-hidden transition-all duration-75 flex flex-col items-center justify-center p-6 select-none cursor-pointer ${
          phase === 'go'
            ? 'bg-gradient-to-br from-emerald-400 to-cyan-400 border-2 border-white shadow-[0_0_90px_rgba(0,229,155,0.45)]'
            : phase === 'charging'
            ? 'bg-[#170B12] border border-rose-500/40 shadow-[inset_0_0_80px_rgba(244,63,94,0.18)]'
            : phase === 'false_start'
            ? 'bg-[#221409] border border-amber-400/50 animate-shake'
            : 'arena-stage hover:border-cyan-400/40'
        }`}
      >
        {ripple && (
          <span
            key={ripple.key}
            style={{ left: ripple.x, top: ripple.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-cyan-300/70 animate-ping"
          />
        )}

        {/* 5-Pod F1 Neural Gantry */}
        {phase !== 'idle' && (
          <div className="flex items-center gap-3 mb-8 px-5 py-2.5 rounded-2xl bg-black/45 border border-white/10">
            {[1, 2, 3, 4, 5].map((pod) => {
              const litRed = phase === 'charging' && gantryLights >= pod;
              const litGo = phase === 'go';
              return (
                <span
                  key={pod}
                  className={`w-5 h-5 rounded-full transition-all duration-100 ${
                    litGo
                      ? 'bg-white shadow-[0_0_18px_#fff] scale-110'
                      : litRed
                      ? 'bg-rose-500 shadow-[0_0_16px_#f43f5e] scale-105'
                      : 'bg-zinc-800 border border-white/10'
                  }`}
                />
              );
            })}
          </div>
        )}

        {phase === 'idle' && (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 animate-pulse-glow">
              <Zap className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white tracking-tight">
                Reaction Time Gantry
              </h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                5 lights charge, then silence. Trigger the moment the stage explodes green.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-sm shadow-lg shadow-cyan-500/25">
              Tap Anywhere or Press Space
            </span>
          </div>
        )}

        {phase === 'charging' && (
          <div className="text-center space-y-1">
            <div className="text-3xl font-display font-extrabold text-rose-200 tracking-tight">
              {gantryLights < 5 ? 'Charging Lights...' : 'Hold For Signal...'}
            </div>
            <p className="text-xs text-rose-300/75 uppercase tracking-widest">Do not jump the start</p>
          </div>
        )}

        {phase === 'go' && (
          <div className="text-center">
            <div className="text-6xl sm:text-7xl font-display font-extrabold text-zinc-950 tracking-tighter">
              STRIKE!
            </div>
          </div>
        )}

        {phase === 'false_start' && (
          <div className="text-center space-y-2">
            <div className="text-4xl font-display font-extrabold text-amber-300">JUMP START!</div>
            <p className="text-sm text-amber-200/80">You moved before the green signal. Tap to reset trial.</p>
          </div>
        )}

        {phase === 'split' && lastMs !== null && (
          <div className="text-center space-y-2 animate-pop-in">
            <div className={`text-xs font-bold uppercase tracking-[0.2em] ${speedTag(lastMs).color}`}>
              {speedTag(lastMs).label}
            </div>
            <div className="text-6xl font-display font-extrabold font-mono-tabular text-white">
              {Math.round(lastMs)}
              <span className="text-2xl text-cyan-300 ml-1">ms</span>
            </div>
            <p className="text-xs text-zinc-400 pt-2">Tap or press Space for next light sequence</p>
          </div>
        )}
      </button>
    </div>
  );
}
