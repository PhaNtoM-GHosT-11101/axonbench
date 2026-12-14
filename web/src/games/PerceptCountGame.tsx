import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Minus, Plus, Sparkles } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { prepareCanvas } from '../lib/fx';
import { scorePerceptCount } from '../lib/scoring';
import type { Point2D } from '../types/api';
import type { GameCompletion } from './ReactionTimeGame';

interface DailyCountSpec {
  flash_ms: number;
  dots: Point2D[];
}

interface Props {
  dailySpec?: DailyCountSpec;
  onDailyAnswer?: (guessCount: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateRandomDots(diff: Difficulty): DailyCountSpec {
  const n = Math.floor(18 + Math.random() * (diff === 'extreme' ? 74 : diff === 'hard' ? 66 : 58));
  const dots: Point2D[] = [];
  let attempts = 0;
  while (dots.length < n && attempts < 2000) {
    attempts++;
    const x = 0.1 + Math.random() * 0.8;
    const y = 0.12 + Math.random() * 0.76;
    if (!dots.some((d) => Math.hypot(d.x - x, d.y - y) < 0.055)) {
      dots.push({ x, y });
    }
  }
  const flash_ms = diff === 'extreme' ? 450 : diff === 'hard' ? 680 : 920;
  return { flash_ms, dots };
}

export function PerceptCountGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'flash' | 'guess' | 'reveal'>(isDaily ? 'flash' : 'idle');
  const [spec, setSpec] = useState<DailyCountSpec>(() => dailySpec ?? { flash_ms: 900, dots: [] });
  const [guess, setGuess] = useState<number>(40);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);
  const lastSoundValRef = useRef<number>(40);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuess(40);
      setScore(null);
      setPhase('flash');
      runStartRef.current = performance.now();
      timerRef.current = window.setTimeout(() => setPhase('guess'), dailySpec.flash_ms);
      return () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
      };
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [dailySpec]);

  useEffect(() => {
    if (phase === 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 660;
    const h = 260;
    const ctx = prepareCanvas(canvas, w, h);
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    if (phase === 'flash' || phase === 'reveal') {
      spec.dots.forEach((d, idx) => {
        const px = d.x * w;
        const py = d.y * h;
        const grad = ctx.createRadialGradient(px, py, 1, px, py, 11);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.45, phase === 'reveal' ? '#00E59B' : '#06E5FF');
        grad.addColorStop(1, 'rgba(0, 229, 155, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.fill();

        if (phase === 'reveal' && idx % 5 === 4) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), px, py - 8);
        }
      });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let gx = 24; gx < w; gx += 36) {
        for (let gy = 24; gy < h; gy += 36) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }
      ctx.fillStyle = 'rgba(161, 161, 170, 0.75)';
      ctx.font = '500 13px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Swarm concealed — drag the dial below to match your instinct', w / 2, h / 2);
    }
  }, [phase, spec]);

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const generated = generateRandomDots(difficulty);
    setSpec(generated);
    setGuess(38);
    setScore(null);
    setPhase('flash');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPhase('guess'), generated.flash_ms);
  };

  const setCountClamped = (val: number) => {
    const next = Math.max(5, Math.min(110, Math.round(val)));
    if (next !== lastSoundValRef.current) {
      soundEngine.dialDetent();
      lastSoundValRef.current = next;
    }
    setGuess(next);
  };

  const handleDialPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setCountClamped(5 + frac * 105);
  };

  const lockGuess = () => {
    const actual = spec.dots.length;
    const pts = scorePerceptCount(guess, actual);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess, actual },
        });
      }, 1500);
    }
  };

  const dialPct = ((guess - 5) / 105) * 100;

  return (
    <div className="rounded-[4px] arena-stage p-5 sm:p-7 min-h-[410px] flex flex-col justify-between">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-[4px] bg-[#28DCFF]/10 border border-[#28DCFF]/35 flex items-center justify-center text-[#28DCFF]">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-mono-tabular font-bold text-2xl text-white">Dot Count</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
              A cluster flashes briefly. Dial your intuitive count estimate.
            </p>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-3 py-1 rounded-[3px] text-[11px] font-mono-tabular uppercase border cursor-pointer ${
                  difficulty === d
                    ? 'border-[#28DCFF] text-[#28DCFF] bg-[#28DCFF]/10 font-bold'
                    : 'border-white/[0.12] text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-7 py-2.5 btn-primary text-xs cursor-pointer"
          >
            Flash Swarm
          </button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '250px' }}
            className="rounded-2xl bg-black/45 border border-white/[0.06]"
          />

          {phase === 'flash' && (
            <div className="pt-4 text-center text-xs uppercase tracking-[0.2em] text-cyan-300 font-semibold">
              Scanning Swarm...
            </div>
          )}

          {phase === 'guess' && (
            <div className="pt-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCountClamped(guess - 5)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono-tabular text-zinc-300 cursor-pointer"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    onClick={() => setCountClamped(guess - 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-center">
                  <span className="text-3xl font-display font-extrabold font-mono-tabular text-white">
                    {guess}
                  </span>
                  <span className="text-xs text-zinc-400 ml-1.5">nodes</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCountClamped(guess + 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCountClamped(guess + 5)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono-tabular text-zinc-300 cursor-pointer"
                  >
                    +5
                  </button>
                </div>
              </div>

              {/* Tactile Custom Scrubber */}
              <div
                ref={dialRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleDialPointer(e);
                }}
                onPointerMove={(e) => e.buttons === 1 && handleDialPointer(e)}
                className="relative h-10 rounded-xl bg-black/50 border border-white/10 overflow-hidden cursor-ew-resize touch-none select-none flex items-center"
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500/20 to-emerald-400/35"
                  style={{ width: `${dialPct}%` }}
                />
                <div
                  className="absolute inset-y-1 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#00E59B]"
                  style={{ left: `calc(${dialPct}% - 3px)` }}
                />
              </div>

              <button
                type="button"
                onClick={lockGuess}
                className="w-full py-2.5 btn-primary text-xs cursor-pointer"
              >
                Lock Estimate ({guess})
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-4 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-4 text-sm font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Your Guess</span>
                  <span className="text-white font-bold text-lg">{guess}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Actual</span>
                  <span className="text-emerald-300 font-bold text-lg">{spec.dots.length}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Precision</span>
                  <span className="text-amber-300 font-extrabold text-lg">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guess)}
                  className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  {dailyFinalStep ? 'Finish Daily' : 'Next Round'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
