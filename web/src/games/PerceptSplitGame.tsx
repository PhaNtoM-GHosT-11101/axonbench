import { useEffect, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { scorePerceptSplit } from '../lib/scoring';
import type { GameCompletion } from './ReactionTimeGame';

interface SplitSpec {
  target_pct: number;
  ratio_label: string;
  inverted_orientation: boolean;
}

interface Props {
  dailySpec?: SplitSpec;
  onDailyAnswer?: (guessPct: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
}

function generateSplitSpec(): SplitSpec {
  const pcts = [17, 23, 28, 34, 38, 42, 62, 67, 73, 79, 84];
  const target = pcts[Math.floor(Math.random() * pcts.length)];
  return {
    target_pct: target,
    ratio_label: `${target}%`,
    inverted_orientation: Math.random() > 0.5,
  };
}

export function PerceptSplitGame({ dailySpec, onDailyAnswer, onBeginRun, onComplete }: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'active' | 'reveal'>(isDaily ? 'active' : 'idle');
  const [spec, setSpec] = useState<SplitSpec>(() => dailySpec ?? generateSplitSpec());
  const [guessPct, setGuessPct] = useState<number>(50);
  const [score, setScore] = useState<number | null>(null);

  const runStartRef = useRef<number>(performance.now());
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setPhase('active');
      runStartRef.current = performance.now();
    }
  }, [dailySpec]);

  const startStandalone = async () => {
    soundEngine.tick(720);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    setSpec(generateSplitSpec());
    setGuessPct(50);
    setScore(null);
    setPhase('active');
  };

  const updateFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'active' || !barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const raw = ((e.clientX - rect.left) / rect.width) * 100;
    setGuessPct(Math.round(Math.max(2, Math.min(98, raw)) * 10) / 10);
  };

  const lockSplit = () => {
    if (phase !== 'active') return;
    const pts = scorePerceptSplit(guessPct, spec.target_pct);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);

    if (isDaily && onDailyAnswer) {
      onDailyAnswer(guessPct);
      return;
    }

    setPhase('reveal');
    const durationMs = Math.max(1150, Math.round(performance.now() - runStartRef.current));
    window.setTimeout(() => {
      onComplete?.({
        rawValue: pts,
        durationMs,
        metadata: { guess_pct: guessPct, target_pct: spec.target_pct },
      });
    }, 1450);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-10 min-h-[380px] flex flex-col justify-center">
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Scissors className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Chroma Split (Proportion)</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Place your divider on an unmarked span at the exact requested percentage with zero ruler guides.
            </p>
            <button
              type="button"
              onClick={() => void startStandalone()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Proportion Split
            </button>
          </div>
        ) : (
          <div className="max-w-xl mx-auto w-full space-y-8">
            <div className="text-center space-y-1">
              <div className="text-xs uppercase tracking-widest text-slate-400">
                Slice From Left Edge At Exactly
              </div>
              <div className="text-5xl font-display font-extrabold font-mono-tabular text-cyan-300">
                {spec.ratio_label}
              </div>
            </div>

            <div
              ref={barRef}
              onPointerDown={updateFromPointer}
              onPointerMove={(e) => e.buttons === 1 && updateFromPointer(e)}
              className="relative h-14 rounded-xl bg-white/[0.06] border border-white/15 overflow-hidden cursor-ew-resize touch-none select-none"
            >
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-500/35 to-cyan-400/20"
                style={{ width: `${guessPct}%` }}
              />
              <div
                className="absolute inset-y-0 w-1 bg-amber-400 shadow-[0_0_15px_#FBBF24]"
                style={{ left: `calc(${guessPct}% - 2px)` }}
              />
              {phase === 'reveal' && (
                <div
                  className="absolute inset-y-0 w-1 bg-emerald-400 shadow-[0_0_15px_#10F48B]"
                  style={{ left: `calc(${spec.target_pct}% - 2px)` }}
                />
              )}
            </div>

            {phase === 'active' && (
              <button
                type="button"
                onClick={lockSplit}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Lock Split Here
              </button>
            )}

            {phase === 'reveal' && score !== null && (
              <div className="text-center text-xs font-mono-tabular text-slate-300">
                <span className="text-amber-300">Your Split: {guessPct.toFixed(1)}%</span> •{' '}
                <span className="text-emerald-300">Target: {spec.target_pct}%</span> •{' '}
                <span className="text-white font-bold">{score.toFixed(1)} pts</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
