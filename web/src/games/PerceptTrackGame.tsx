import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Navigation } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { FxLayer, prepareCanvas } from '../lib/fx';
import { scorePerceptTrack, simulateTrackTrajectory } from '../lib/scoring';
import type { GameCompletion } from './ReactionTimeGame';

interface TrackSpec {
  start_x: number;
  start_y: number;
  vx: number;
  vy: number;
  gravity: number;
  occlusion_x: number;
  bounce_top: boolean;
}

interface Props {
  dailySpec?: TrackSpec;
  onDailyAnswer?: (guessImpactY: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateTrackSpec(diff: Difficulty = 'normal'): TrackSpec {
  const vxBase = diff === 'extreme' ? 0.58 : diff === 'hard' ? 0.51 : 0.45;
  const occBase = diff === 'extreme' ? 0.34 : diff === 'hard' ? 0.43 : 0.52;
  return {
    start_x: 0.06,
    start_y: 0.25 + Math.random() * 0.5,
    vx: vxBase + Math.random() * 0.18,
    vy: -0.4 + Math.random() * 0.65,
    gravity: 0.25 + Math.random() * 0.3,
    occlusion_x: occBase + Math.random() * 0.1,
    bounce_top: true,
  };
}

export function PerceptTrackGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'flying' | 'aiming' | 'reveal'>(
    isDaily ? 'flying' : 'idle'
  );
  const [spec, setSpec] = useState<TrackSpec>(() => dailySpec ?? generateTrackSpec());
  const [guessY, setGuessY] = useState<number>(0.5);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef(new FxLayer());
  const runStartRef = useRef<number>(performance.now());
  const rafRef = useRef<number | null>(null);

  const sim = simulateTrackTrajectory(spec);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuessY(0.5);
      setScore(null);
      fxRef.current = new FxLayer();
      setPhase('flying');
      runStartRef.current = performance.now();
    }
  }, [dailySpec]);

  useEffect(() => {
    if (phase === 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 660;
    const h = 270;

    let stepIdx = phase === 'reveal' ? 0 : 0;
    // Start ghost replay right from occlusion boundary during reveal!
    if (phase === 'reveal') {
      const occIdx = sim.points.findIndex((p) => p.x >= spec.occlusion_x);
      stepIdx = occIdx >= 0 ? occIdx : 0;
    }

    let lastNow = performance.now();
    let wallBouncedLast = false;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const ctx = prepareCanvas(canvas, w, h);
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      // Top & bottom elastic rails
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0.08 * h);
      ctx.lineTo(w, 0.08 * h);
      ctx.moveTo(0, 0.92 * h);
      ctx.lineTo(w, 0.92 * h);
      ctx.stroke();

      // Right target wall
      const wallX = 0.94 * w;
      ctx.strokeStyle = 'rgba(0, 229, 155, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wallX, 0.08 * h);
      ctx.lineTo(wallX, 0.92 * h);
      ctx.stroke();

      // Step animation index
      if (phase === 'flying') {
        stepIdx += 2;
      } else if (phase === 'reveal' && stepIdx < sim.points.length - 1) {
        stepIdx = Math.min(sim.points.length - 1, stepIdx + 2);
        if (stepIdx === sim.points.length - 1) {
          fxRef.current.burst(wallX, sim.impactY * h, '#00E59B', 18, 220);
          fxRef.current.ring(wallX, sim.impactY * h, '#00E59B', 44);
        }
      }

      // Comet glowing path
      const occX = spec.occlusion_x * w;
      const maxDrawIdx =
        phase === 'aiming'
          ? sim.points.length - 1
          : Math.min(stepIdx, sim.points.length - 1);

      ctx.save();
      ctx.strokeStyle = phase === 'reveal' ? '#00E59B' : '#06E5FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= maxDrawIdx; i++) {
        const pt = sim.points[i];
        if (phase !== 'reveal' && pt.x > spec.occlusion_x) break;
        if (i === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      }
      ctx.stroke();
      ctx.restore();

      // Bounce spark detection during flight
      if (phase === 'flying' && maxDrawIdx > 1 && maxDrawIdx < sim.points.length) {
        const p = sim.points[maxDrawIdx];
        if ((p.y <= 0.095 || p.y >= 0.905) && !wallBouncedLast && p.x <= spec.occlusion_x) {
          wallBouncedLast = true;
          soundEngine.wallBounce();
          fxRef.current.burst(p.x * w, p.y * h, '#06E5FF', 10, 140);
        } else if (p.y > 0.12 && p.y < 0.88) {
          wallBouncedLast = false;
        }
      }

      // Occlusion blackout panel (faded translucent in reveal so player sees inside!)
      ctx.fillStyle = phase === 'reveal' ? 'rgba(10, 14, 24, 0.45)' : 'rgba(8, 10, 17, 0.94)';
      ctx.fillRect(occX, 0, wallX - occX - 2, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(occX, 0);
      ctx.lineTo(occX, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active Comet Head
      const head = sim.points[maxDrawIdx];
      if (
        head &&
        ((phase === 'flying' && head.x <= spec.occlusion_x) ||
          (phase === 'reveal' && maxDrawIdx < sim.points.length - 1))
      ) {
        const hx = head.x * w;
        const hy = head.y * h;
        const grad = ctx.createRadialGradient(hx, hy, 1, hx, hy, 15);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.4, phase === 'reveal' ? '#00E59B' : '#06E5FF');
        grad.addColorStop(1, 'rgba(6, 229, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(hx, hy, 15, 0, Math.PI * 2);
        ctx.fill();
      }

      // User Reticle Marker
      if (phase === 'aiming' || phase === 'reveal') {
        ctx.fillStyle = '#FFB020';
        ctx.beginPath();
        ctx.arc(wallX, guessY * h, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // True impact marker once ghost arrives
      if (phase === 'reveal' && maxDrawIdx >= sim.points.length - 1) {
        ctx.fillStyle = '#00E59B';
        ctx.beginPath();
        ctx.arc(wallX, sim.impactY * h, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      fxRef.current.stepAndDraw(ctx, dt);

      if (phase === 'flying') {
        if (head && head.x < spec.occlusion_x && stepIdx < sim.points.length - 1) {
          rafRef.current = requestAnimationFrame(render);
        } else {
          setPhase('aiming');
        }
      } else if (phase === 'reveal' && (stepIdx < sim.points.length - 1 || !fxRef.current.isEmpty())) {
        rafRef.current = requestAnimationFrame(render);
      }
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, spec, guessY, sim]);

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    fxRef.current = new FxLayer();
    setSpec(generateTrackSpec(difficulty));
    setGuessY(0.5);
    setScore(null);
    setPhase('flying');
  };

  const handleAimPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'aiming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / rect.height;
    setGuessY(Math.max(0.08, Math.min(0.92, ny)));
  };

  const lockPrediction = () => {
    if (phase !== 'aiming') return;
    const pts = scorePerceptTrack(guessY, sim.impactY);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess_y: guessY, actual_y: sim.impactY },
        });
      }, 1750);
    }
  };

  return (
    <div className="rounded-[4px] arena-stage p-5 sm:p-7 min-h-[410px] flex flex-col justify-between">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-[4px] bg-[#28DCFF]/10 border border-[#28DCFF]/35 flex items-center justify-center text-[#28DCFF]">
            <Navigation className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-mono-tabular font-bold text-2xl text-white">Ball Track</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
              Watch the projectile enter the occluded zone and mark where it strikes the right wall.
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
            Launch Ball
          </button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleAimPointer(e);
            }}
            onPointerMove={(e) => e.buttons === 1 && handleAimPointer(e)}
            style={{ width: '100%', height: '270px' }}
            className="rounded-2xl bg-black/50 border border-white/[0.06] cursor-crosshair touch-none"
          />

          {phase === 'flying' && (
            <div className="pt-4 text-center text-xs uppercase tracking-[0.2em] text-cyan-300 font-semibold">
              Tracking Launch Vector...
            </div>
          )}

          {phase === 'aiming' && (
            <div className="pt-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Click or drag canvas vertically to position amber reticle</span>
                <span className="font-mono-tabular text-amber-300 font-bold">
                  {(guessY * 100).toFixed(1)}%
                </span>
              </div>
              <button
                type="button"
                onClick={lockPrediction}
                className="w-full py-2.5 btn-primary text-xs cursor-pointer"
              >
                Lock Impact Point
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-4 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-4 text-sm font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Your Mark</span>
                  <span className="text-amber-300 font-bold text-lg">{(guessY * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Impact</span>
                  <span className="text-emerald-300 font-bold text-lg">{(sim.impactY * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Precision</span>
                  <span className="text-white font-extrabold text-lg">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guessY)}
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
