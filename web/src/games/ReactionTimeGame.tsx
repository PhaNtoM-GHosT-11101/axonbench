import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, Zap } from 'lucide-react';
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

type Phase = 'idle' | 'charging' | 'go' | 'decoy' | 'false_start' | 'split';
type ReflexMode = 'visual' | 'audio' | 'gonogo';

const TOTAL_TRIALS = 5;

function speedTag(ms: number): { label: string; color: string } {
  if (ms < 165) return { label: 'PRO REFLEX', color: 'text-[#28DCFF]' };
  if (ms < 195) return { label: 'LIGHTNING', color: 'text-emerald-300' };
  if (ms < 235) return { label: 'SHARP', color: 'text-sky-300' };
  if (ms < 285) return { label: 'AVERAGE', color: 'text-amber-300' };
  return { label: 'WARMING UP', color: 'text-zinc-400' };
}

export function ReactionTimeGame({ onBeginRun, onComplete }: Props) {
  const [mode, setMode] = useState<ReflexMode>('visual');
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

    const stepMs = 220;
    for (let i = 1; i <= 5; i++) {
      timersRef.current.push(
        window.setTimeout(() => {
          setGantryLights(i);
          if (mode !== 'audio') soundEngine.gantryLight(i);
        }, i * stepMs)
      );
    }

    const randomHoldMs = 700 + Math.random() * 2000;
    const isDecoy = mode === 'gonogo' && Math.random() < 0.34;

    timersRef.current.push(
      window.setTimeout(() => {
        requestAnimationFrame(() => {
          if (isDecoy) {
            soundEngine.tick(340, 0.08, 0.08);
            setPhase('decoy');
            timersRef.current.push(
              window.setTimeout(() => {
                // Player successfully ignored decoy -> fire real green signal after short hold
                setPhase('charging');
                timersRef.current.push(
                  window.setTimeout(() => {
                    requestAnimationFrame(() => {
                      goTimeRef.current = performance.now();
                      soundEngine.goSnap();
                      setPhase('go');
                    });
                  }, 650 + Math.random() * 1100)
                );
              }, 1100)
            );
          } else {
            goTimeRef.current = performance.now();
            soundEngine.goSnap();
            setPhase('go');
          }
        });
      }, 5 * stepMs + randomHoldMs)
    );
  }, [mode]);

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
      if (phase === 'charging' || phase === 'decoy') {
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
              mode,
              trials: nextTrials.map((t) => Math.round(t)),
              false_starts: falseStarts,
            },
          });
        } else {
          setPhase('split');
        }
      }
    },
    [phase, trials, falseStarts, mode, launchTrial, onComplete]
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
    <div className="space-y-4 animate-stage-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2">
          {Array.from({ length: TOTAL_TRIALS }).map((_, idx) => {
            const val = trials[idx];
            return (
              <div
                key={idx}
                className={`px-3 py-1 rounded-lg border text-xs font-mono-tabular transition-all ${
                  val !== undefined
                    ? 'bg-[#28DCFF]/15 border-[#28DCFF]/40 text-[#28DCFF] font-bold'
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
              Live Avg: <span className="text-[#28DCFF] font-bold">{runningAvg} ms</span>
            </>
          ) : (
            'Click or Space'
          )}
        </div>
      </div>

      <button
        ref={stageRef}
        type="button"
        onPointerDown={(e) => handleAction(e)}
        className={`relative w-full h-[410px] rounded-2xl overflow-hidden transition-all duration-75 flex flex-col items-center justify-center p-6 select-none cursor-pointer ${
          phase === 'go' && mode !== 'audio'
            ? 'bg-gradient-to-br from-emerald-400 to-[#28DCFF] border-2 border-white shadow-[0_0_80px_rgba(40,220,255,0.4)]'
            : phase === 'go' && mode === 'audio'
            ? 'bg-gradient-to-br from-[#28DCFF]/25 to-emerald-400/20 border-2 border-[#28DCFF]'
            : phase === 'decoy'
            ? 'bg-gradient-to-br from-blue-600/80 to-indigo-700/80 border-2 border-blue-300'
            : phase === 'charging'
            ? 'bg-[#170B12] border border-rose-500/40'
            : phase === 'false_start'
            ? 'bg-[#221409] border border-amber-400/50 animate-shake'
            : 'arena-stage hover:border-white/25'
        }`}
      >
        {ripple && (
          <span
            key={ripple.key}
            style={{ left: ripple.x, top: ripple.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-[#28DCFF]/80 animate-ping"
          />
        )}

        {phase !== 'idle' && (
          <div className="flex items-center gap-3 mb-7 px-5 py-2.5 rounded-2xl bg-black/45 border border-white/10">
            {[1, 2, 3, 4, 5].map((pod) => {
              const litRed = phase === 'charging' && gantryLights >= pod;
              const litGo = phase === 'go';
              const litDecoy = phase === 'decoy';
              return (
                <span
                  key={pod}
                  className={`w-4 h-4 rounded-full transition-all duration-100 ${
                    litGo
                      ? 'bg-white shadow-[0_0_16px_#fff] scale-110'
                      : litDecoy
                      ? 'bg-blue-400 shadow-[0_0_16px_#60a5fa]'
                      : litRed
                      ? 'bg-rose-500 shadow-[0_0_14px_#f43f5e]'
                      : 'bg-zinc-800 border border-white/10'
                  }`}
                />
              );
            })}
          </div>
        )}

        {phase === 'idle' && (
          <div className="text-center space-y-5" onPointerDown={(e) => e.stopPropagation()}>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#28DCFF]/10 border border-[#28DCFF]/30 flex items-center justify-center text-[#28DCFF]">
              {mode === 'audio' ? <Volume2 className="w-7 h-7" /> : <Zap className="w-7 h-7" />}
            </div>
            <div>
              <h3 className="font-display font-bold text-2xl text-white">Reaction Time</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
                {mode === 'audio'
                  ? 'Eyes closed / sound only: strike the instant you hear the sharp audio snap.'
                  : mode === 'gonogo'
                  ? 'Strike ONLY on Green. Ignore Blue decoy flashes!'
                  : '5 lights charge, then silence. Trigger the moment the stage flashes green.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(
                [
                  ['visual', 'Visual Flash'],
                  ['audio', 'Audio Cue'],
                  ['gonogo', 'Go / No-Go'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                    mode === m
                      ? 'border-[#28DCFF] text-[#28DCFF] bg-[#28DCFF]/10'
                      : 'border-white/[0.1] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onPointerDown={() => void startRun()}
              className="px-7 py-3 btn-primary text-xs cursor-pointer"
            >
              Start 5 Trials
            </button>
          </div>
        )}

        {phase === 'charging' && (
          <div className="text-center space-y-1">
            <div className="text-3xl font-display font-bold text-rose-200">
              {mode === 'audio' ? 'Listen Carefully...' : gantryLights < 5 ? 'Charging...' : 'Hold Steady...'}
            </div>
            <p className="text-xs text-rose-300/70 uppercase tracking-widest">
              {mode === 'gonogo' ? 'Wait for Green (Ignore Blue)' : 'Do not anticipate'}
            </p>
          </div>
        )}

        {phase === 'decoy' && (
          <div className="text-center space-y-1">
            <div className="text-4xl font-display font-extrabold text-white">HOLD! (BLUE DECOY)</div>
            <p className="text-xs text-blue-100">Wait for Green</p>
          </div>
        )}

        {phase === 'go' && (
          <div className="text-center">
            <div className="text-6xl font-display font-extrabold text-zinc-950 tracking-tighter">
              {mode === 'audio' ? 'NOW!' : 'STRIKE!'}
            </div>
          </div>
        )}

        {phase === 'false_start' && (
          <div className="text-center space-y-2">
            <div className="text-3xl font-display font-extrabold text-amber-300">FALSE START!</div>
            <p className="text-xs text-amber-200/80">Wait for the true signal. Click to retry this trial.</p>
          </div>
        )}

        {phase === 'split' && lastMs !== null && (
          <div className="text-center space-y-3 animate-pop-in w-full max-w-xs">
            <div className={`text-xs font-bold uppercase tracking-[0.2em] ${speedTag(lastMs).color}`}>
              {speedTag(lastMs).label}
            </div>
            <div className="text-5xl font-display font-extrabold font-mono-tabular text-white">
              {Math.round(lastMs)}
              <span className="text-xl text-[#28DCFF] ml-1">ms</span>
            </div>

            {/* Live Benchmark Gauge */}
            <div className="space-y-1 pt-1">
              <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-[#28DCFF] rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(12, Math.min(100, 100 - (lastMs - 120) / 2.5))}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono-tabular text-zinc-500">
                <span>Avg 245ms</span>
                <span>Pro 165ms</span>
              </div>
            </div>

            <p className="text-xs text-zinc-400 pt-1">Click or Space for next trial</p>
          </div>
        )}
      </button>
    </div>
  );
}
