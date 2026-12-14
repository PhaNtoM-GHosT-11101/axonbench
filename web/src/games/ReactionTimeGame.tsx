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
  if (ms < 165) return { label: 'PRO REFLEX', color: 'text-[#D9FF00]' };
  if (ms < 195) return { label: 'LIGHTNING', color: 'text-[#3DFFAE]' };
  if (ms < 235) return { label: 'SHARP', color: 'text-[#00D4FF]' };
  if (ms < 285) return { label: 'AVERAGE', color: 'text-[#FF73E6]' };
  return { label: 'WARMING UP', color: 'text-[#FFF6E5]/65' };
}

export function ReactionTimeGame({ onBeginRun, onComplete }: Props) {
  const [mode, setMode] = useState<ReflexMode>('visual');
  const [phase, setPhase] = useState<Phase>('idle');
  const [gantryLights, setGantryLights] = useState(0);
  const [trials, setTrials] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [falseStarts, setFalseStarts] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);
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
          if (autoAdvance) {
            timersRef.current.push(
              window.setTimeout(() => {
                launchTrial();
              }, 850)
            );
          }
        }
      }
    },
    [phase, trials, falseStarts, mode, autoAdvance, launchTrial, onComplete]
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
                className={`px-3 py-1 rounded-xl border-2 text-xs font-mono-tabular transition-all ${
                  val !== undefined
                    ? 'bg-[#3DFFAE] border-[#0E0D0B] text-[#0E0D0B] font-extrabold shadow-[2px_2px_0px_#0E0D0B]'
                    : idx === trials.length && phase !== 'idle'
                    ? 'bg-[#D9FF00] border-[#0E0D0B] text-[#0E0D0B] font-extrabold'
                    : 'bg-[#1C1A15] border-[#FFF6E5]/15 text-[#FFF6E5]/55'
                }`}
              >
                {val !== undefined ? `${Math.round(val)}ms` : `T${idx + 1}`}
              </div>
            );
          })}
        </div>

        <div className="text-xs text-[#FFF6E5]/70 font-mono-tabular">
          {runningAvg !== null ? (
            <>
              Live Avg: <span className="text-[#D9FF00] font-extrabold">{runningAvg} ms</span>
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
        className={`relative w-full h-[360px] sm:h-[460px] rounded-3xl overflow-hidden transition-all duration-75 flex flex-col items-center justify-center p-4 sm:p-6 select-none cursor-pointer ${
          phase === 'go' && mode !== 'audio'
            ? 'bg-[#3DFFAE] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#D9FF00]'
            : phase === 'go' && mode === 'audio'
            ? 'bg-[#D9FF00] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#3DFFAE]'
            : phase === 'decoy'
            ? 'bg-[#2E5BFF] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#FF73E6]'
            : phase === 'charging'
            ? 'bg-[#FF4D2E] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#0E0D0B]'
            : phase === 'false_start'
            ? 'bg-[#FF73E6] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#0E0D0B] animate-shake'
            : 'arena-stage'
        }`}
      >
        {ripple && (
          <span
            key={ripple.key}
            style={{ left: ripple.x, top: ripple.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-[3px] border-[#D9FF00] animate-ping"
          />
        )}

        {phase !== 'idle' && (
          <div className="flex items-center gap-3 mb-7 px-5 py-2.5 rounded-2xl bg-[#0E0D0B] border-2 border-[#FFF6E5]/20 shadow-[3px_3px_0px_rgba(0,0,0,0.4)]">
            {[1, 2, 3, 4, 5].map((pod) => {
              const litRed = phase === 'charging' && gantryLights >= pod;
              const litGo = phase === 'go';
              const litDecoy = phase === 'decoy';
              return (
                <span
                  key={pod}
                  className={`w-4 h-4 rounded-full border border-[#0E0D0B] transition-all duration-100 ${
                    litGo
                      ? 'bg-[#0E0D0B] scale-110'
                      : litDecoy
                      ? 'bg-[#00D4FF] scale-105'
                      : litRed
                      ? 'bg-[#D9FF00] scale-110'
                      : 'bg-[#26221C]'
                  }`}
                />
              );
            })}
          </div>
        )}

        {phase === 'idle' && (
          <div className="text-center space-y-5" onPointerDown={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#3DFFAE] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] -rotate-3 flex items-center justify-center text-[#0E0D0B]">
              {mode === 'audio' ? <Volume2 className="w-8 h-8 stroke-[2.5]" /> : <Zap className="w-8 h-8 stroke-[2.5]" />}
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Reaction Time</h3>
              <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
                {mode === 'audio'
                  ? 'Eyes closed / sound only: strike the instant you hear the sharp audio snap.'
                  : mode === 'gonogo'
                  ? 'Strike ONLY on Green. Ignore Blue decoy flashes!'
                  : '5 lights charge, then silence. Trigger the moment the stage pops mint green.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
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
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-display font-extrabold border-2 cursor-pointer transition ${
                    mode === m
                      ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                      : 'bg-[#221E18] border-[#FFF6E5]/15 text-[#FFF6E5]/75 hover:text-[#FFF6E5]'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono-tabular font-extrabold border-2 cursor-pointer transition ${
                  autoAdvance
                    ? 'bg-[#3DFFAE] text-[#0E0D0B] border-[#0E0D0B]'
                    : 'bg-[#221E18] border-[#FFF6E5]/15 text-[#FFF6E5]/65'
                }`}
              >
                Auto Next: {autoAdvance ? 'ON' : 'OFF'}
              </button>
            </div>

            <button
              type="button"
              onPointerDown={() => void startRun()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Start 5 Trials
            </button>
          </div>
        )}

        {phase === 'charging' && (
          <div className="text-center space-y-1.5">
            <div className="text-4xl font-display font-extrabold text-[#0E0D0B]">
              {mode === 'audio' ? 'Listen Carefully...' : gantryLights < 5 ? 'Charging...' : 'Hold Steady...'}
            </div>
            <p className="text-xs font-mono-tabular font-extrabold text-[#FFF6E5] uppercase tracking-widest">
              {mode === 'gonogo' ? 'Wait for Green (Ignore Blue)' : 'Do not anticipate'}
            </p>
          </div>
        )}

        {phase === 'decoy' && (
          <div className="text-center space-y-1">
            <div className="text-4xl font-display font-extrabold text-[#FFF6E5]">HOLD! (BLUE DECOY)</div>
            <p className="text-xs font-bold text-[#D9FF00] uppercase tracking-wider">Wait for Green</p>
          </div>
        )}

        {phase === 'go' && (
          <div className="text-center">
            <div className="text-6xl font-display font-extrabold text-[#0E0D0B] tracking-tighter">
              {mode === 'audio' ? 'NOW!' : 'STRIKE!'}
            </div>
          </div>
        )}

        {phase === 'false_start' && (
          <div className="text-center space-y-2">
            <div className="text-4xl font-display font-extrabold text-[#0E0D0B]">FALSE START!</div>
            <p className="text-xs font-bold text-[#0E0D0B]/80">Wait for the true signal. Click to retry this trial.</p>
          </div>
        )}

        {phase === 'split' && lastMs !== null && (
          <div className="text-center space-y-3 animate-pop-in w-full max-w-xs">
            <div className={`text-xs font-mono-tabular font-extrabold uppercase tracking-[0.2em] ${speedTag(lastMs).color}`}>
              {speedTag(lastMs).label}
            </div>
            <div className="text-5xl font-display font-extrabold font-mono-tabular text-[#FFF6E5]">
              {Math.round(lastMs)}
              <span className="text-xl text-[#D9FF00] ml-1">ms</span>
            </div>

            {/* Live Benchmark Gauge */}
            <div className="space-y-1.5 pt-1">
              <div className="relative h-3 rounded-full bg-[#0E0D0B] border-2 border-[#FFF6E5]/20 overflow-hidden">
                <div
                  className="h-full bg-[#D9FF00] rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(12, Math.min(100, 100 - (lastMs - 120) / 2.5))}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono-tabular text-[#FFF6E5]/55">
                <span>Avg 245ms</span>
                <span>Pro 165ms</span>
              </div>
            </div>

            <p className="text-xs font-bold text-[#FFF6E5]/65 pt-1">Click or Space for next trial</p>
          </div>
        )}
      </button>
    </div>
  );
}
