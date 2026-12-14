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
      ctx.strokeStyle = 'rgba(255,246,229,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      // Top & bottom elastic rails
      ctx.strokeStyle = 'rgba(255,246,229,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0.08 * h);
      ctx.lineTo(w, 0.08 * h);
      ctx.moveTo(0, 0.92 * h);
      ctx.lineTo(w, 0.92 * h);
      ctx.stroke();

      // Right target wall
      const wallX = 0.94 * w;
      ctx.strokeStyle = '#3DFFAE';
      ctx.lineWidth = 3;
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
          fxRef.current.burst(wallX, sim.impactY * h, '#3DFFAE', 18, 220);
          fxRef.current.ring(wallX, sim.impactY * h, '#3DFFAE', 44);
        }
      }

      // Comet crisp path
      const occX = spec.occlusion_x * w;
      const maxDrawIdx =
        phase === 'aiming'
          ? sim.points.length - 1
          : Math.min(stepIdx, sim.points.length - 1);

      ctx.save();
      ctx.strokeStyle = phase === 'reveal' ? '#3DFFAE' : '#D9FF00';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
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
          fxRef.current.burst(p.x * w, p.y * h, '#D9FF00', 10, 140);
        } else if (p.y > 0.12 && p.y < 0.88) {
          wallBouncedLast = false;
        }
      }

      // Occlusion curtain panel (semi-transparent on reveal)
      ctx.fillStyle = phase === 'reveal' ? 'rgba(14, 13, 11, 0.5)' : 'rgba(14, 13, 11, 0.96)';
      ctx.fillRect(occX, 0, wallX - occX - 2, h);
      ctx.strokeStyle = 'rgba(255,246,229,0.28)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(occX, 0);
      ctx.lineTo(occX, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active Pop-Art Ball
      const head = sim.points[maxDrawIdx];
      if (
        head &&
        ((phase === 'flying' && head.x <= spec.occlusion_x) ||
          (phase === 'reveal' && maxDrawIdx < sim.points.length - 1))
      ) {
        const hx = head.x * w;
        const hy = head.y * h;
        ctx.fillStyle = phase === 'reveal' ? '#3DFFAE' : '#D9FF00';
        ctx.strokeStyle = '#0E0D0B';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // User Reticle Marker
      if (phase === 'aiming' || phase === 'reveal') {
        ctx.fillStyle = '#FF4D2E';
        ctx.beginPath();
        ctx.arc(wallX, guessY * h, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF6E5';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // True impact marker once ghost arrives
      if (phase === 'reveal' && maxDrawIdx >= sim.points.length - 1) {
        ctx.fillStyle = '#3DFFAE';
        ctx.beginPath();
        ctx.arc(wallX, sim.impactY * h, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0E0D0B';
        ctx.lineWidth = 2.2;
        ctx.stroke();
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
    <div className="rounded-3xl arena-stage p-5 sm:p-7 min-h-[420px] flex flex-col justify-between animate-stage-enter">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FF4D2E] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] -rotate-3 flex items-center justify-center text-[#FFF6E5]">
            <Navigation className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Ball Track</h3>
            <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
              Watch the comet cross behind the curtain and mark where it slams into the right wall.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-4 py-1.5 rounded-xl text-xs font-display font-extrabold uppercase border-2 cursor-pointer transition ${
                  difficulty === d
                    ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                    : 'bg-[#221E18] border-[#FFF6E5]/15 text-[#FFF6E5]/70 hover:text-[#FFF6E5]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-8 py-3 btn-primary text-sm cursor-pointer"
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
            className="rounded-2xl bg-[#0E0D0B] border-[2.5px] border-[#FFF6E5]/20 cursor-crosshair touch-none"
          />

          {phase === 'flying' && (
            <div className="pt-4 text-center text-xs uppercase tracking-[0.2em] text-[#D9FF00] font-extrabold">
              Tracking Launch Vector...
            </div>
          )}

          {phase === 'aiming' && (
            <div className="pt-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#FFF6E5]/75">
                <span>Click or drag canvas vertically to position red target mark</span>
                <span className="font-mono-tabular text-[#FF4D2E] font-extrabold">
                  {(guessY * 100).toFixed(1)}%
                </span>
              </div>
              <button
                type="button"
                onClick={lockPrediction}
                className="w-full py-3 btn-primary text-xs cursor-pointer"
              >
                Lock Impact Point
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-4 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 text-sm font-mono-tabular">
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Your Mark</span>
                  <span className="text-[#FF4D2E] font-extrabold text-xl">{(guessY * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Impact</span>
                  <span className="text-[#3DFFAE] font-extrabold text-xl">{(sim.impactY * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Precision</span>
                  <span className="text-[#D9FF00] font-extrabold text-xl">{score.toFixed(1)} pts</span>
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
