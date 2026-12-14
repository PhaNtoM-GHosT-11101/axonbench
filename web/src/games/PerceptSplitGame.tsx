import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Scissors } from 'lucide-react';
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
  dailyFinalStep?: boolean;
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

export function PerceptSplitGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'active' | 'reveal'>(isDaily ? 'active' : 'idle');
  const [spec, setSpec] = useState<SplitSpec>(() => dailySpec ?? generateSplitSpec());
  const [guessPct, setGuessPct] = useState<number>(50);
  const [score, setScore] = useState<number | null>(null);

  const runStartRef = useRef<number>(performance.now());
  const barRef = useRef<HTMLDivElement>(null);
  const lastSoundPctRef = useRef<number>(50);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuessPct(50);
      setScore(null);
      setPhase('active');
      runStartRef.current = performance.now();
    }
  }, [dailySpec]);

  useEffect(() => {
    if (phase !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessPct((p) => Math.max(2, Math.round((p - 0.5) * 10) / 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessPct((p) => Math.min(98, Math.round((p + 0.5) * 10) / 10));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const startStandalone = async () => {
    soundEngine.tick(760);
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
    const clamped = Math.round(Math.max(2, Math.min(98, raw)) * 10) / 10;
    if (Math.abs(clamped - lastSoundPctRef.current) >= 2) {
      soundEngine.dialDetent();
      lastSoundPctRef.current = clamped;
    }
    setGuessPct(clamped);
  };

  const lockSplit = () => {
    if (phase !== 'active') return;
    const pts = scorePerceptSplit(guessPct, spec.target_pct);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1150, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess_pct: guessPct, target_pct: spec.target_pct },
        });
      }, 1550);
    }
  };

  return (
    <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[410px] flex flex-col justify-center">
      {phase === 'idle' ? (
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
            <Scissors className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-white">Laser Caliper Split</h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
              Drag the laser blade across an unmarked titanium bar to slice it at the exact target proportion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-7 py-3 rounded-xl bg-emerald-400 text-zinc-950 font-bold text-sm shadow-lg shadow-emerald-500/25 cursor-pointer hover:brightness-105"
          >
            Launch Caliper
          </button>
        </div>
      ) : (
        <div className="max-w-xl mx-auto w-full space-y-8">
          <div className="text-center space-y-1">
            <div className="text-xs uppercase tracking-[0.22em] text-zinc-400 font-semibold">
              Slice From Left Edge At
            </div>
            <div className="text-6xl font-display font-extrabold font-mono-tabular text-emerald-300">
              {spec.ratio_label}
            </div>
          </div>

          <div
            ref={barRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromPointer(e);
            }}
            onPointerMove={(e) => e.buttons === 1 && updateFromPointer(e)}
            className="relative h-16 rounded-2xl bg-gradient-to-b from-zinc-800/70 to-zinc-900 border border-white/15 overflow-hidden cursor-ew-resize touch-none select-none shadow-inner"
          >
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-500/20 to-amber-400/35"
              style={{ width: `${guessPct}%` }}
            />
            {/* User laser blade */}
            <div
              className="absolute inset-y-0 w-1 bg-amber-300 shadow-[0_0_16px_#FFB020]"
              style={{ left: `calc(${guessPct}% - 2px)` }}
            />

            {/* Reveal ground truth blade + error delta band */}
            {phase === 'reveal' && (
              <>
                <div
                  className="absolute inset-y-0 bg-emerald-400/20 border-x border-emerald-400/40"
                  style={{
                    left: `${Math.min(guessPct, spec.target_pct)}%`,
                    width: `${Math.abs(guessPct - spec.target_pct)}%`,
                  }}
                />
                <div
                  className="absolute inset-y-0 w-1 bg-emerald-300 shadow-[0_0_18px_#00E59B]"
                  style={{ left: `calc(${spec.target_pct}% - 2px)` }}
                />
              </>
            )}
          </div>

          {phase === 'active' && (
            <button
              type="button"
              onClick={lockSplit}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-zinc-950 font-bold text-sm cursor-pointer hover:brightness-105"
            >
              Lock Laser Blade
            </button>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Your Slice</span>
                  <span className="text-amber-300 font-bold text-lg">{guessPct.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Target</span>
                  <span className="text-emerald-300 font-bold text-lg">{spec.target_pct}%</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Precision</span>
                  <span className="text-white font-extrabold text-lg">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guessPct)}
                  className="px-6 py-2.5 rounded-xl bg-emerald-400 text-zinc-950 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  {dailyFinalStep ? 'Finish Gauntlet' : 'Next Round'} <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
