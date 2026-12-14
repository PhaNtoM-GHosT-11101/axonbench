import { useEffect, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { soundEngine } from '../lib/audio';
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
}

function generateTrackSpec(): TrackSpec {
  return {
    start_x: 0.06,
    start_y: 0.25 + Math.random() * 0.5,
    vx: 0.45 + Math.random() * 0.22,
    vy: -0.4 + Math.random() * 0.65,
    gravity: 0.25 + Math.random() * 0.3,
    occlusion_x: 0.52 + Math.random() * 0.12,
    bounce_top: true,
  };
}

export function PerceptTrackGame({ dailySpec, onDailyAnswer, onBeginRun, onComplete }: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'flying' | 'aiming' | 'reveal'>(
    isDaily ? 'flying' : 'idle'
  );
  const [spec, setSpec] = useState<TrackSpec>(() => dailySpec ?? generateTrackSpec());
  const [guessY, setGuessY] = useState<number>(0.5);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runStartRef = useRef<number>(performance.now());
  const rafRef = useRef<number | null>(null);

  const sim = simulateTrackTrajectory(spec);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setPhase('flying');
      runStartRef.current = performance.now();
    }
  }, [dailySpec]);

  useEffect(() => {
    if (phase === 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    let stepIdx = 0;

    const drawScene = (currentIdx: number, showTruth: boolean) => {
      ctx.clearRect(0, 0, w, h);

      // Subtle top/bottom bounce bounds
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0.08 * h);
      ctx.lineTo(w, 0.08 * h);
      ctx.moveTo(0, 0.92 * h);
      ctx.lineTo(w, 0.92 * h);
      ctx.stroke();

      // Target impact wall line
      const wallX = 0.94 * w;
      ctx.strokeStyle = 'rgba(0,240,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wallX, 0.08 * h);
      ctx.lineTo(wallX, 0.92 * h);
      ctx.stroke();

      // Visible trail before occlusion
      const occX = spec.occlusion_x * w;
      ctx.strokeStyle = 'rgba(0,240,255,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const limit = showTruth ? sim.points.length - 1 : currentIdx;
      for (let i = 0; i <= limit && i < sim.points.length; i++) {
        const pt = sim.points[i];
        if (!showTruth && pt.x > spec.occlusion_x) break;
        const px = pt.x * w;
        const py = pt.y * h;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Occlusion curtain
      if (!showTruth) {
        ctx.fillStyle = 'rgba(7, 10, 18, 0.93)';
        ctx.fillRect(occX, 0, wallX - occX - 2, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(occX, 0);
        ctx.lineTo(occX, h);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Flying projectile if before occlusion
      if (phase === 'flying' && currentIdx < sim.points.length) {
        const pt = sim.points[currentIdx];
        if (pt.x <= spec.occlusion_x) {
          ctx.fillStyle = '#00F0FF';
          ctx.shadowColor = '#00F0FF';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // User prediction crosshair on wall
      if (phase === 'aiming' || showTruth) {
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(wallX, guessY * h, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground truth impact marker
      if (showTruth) {
        ctx.fillStyle = '#10F48B';
        ctx.beginPath();
        ctx.arc(wallX, sim.impactY * h, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (phase === 'flying') {
      const animate = () => {
        stepIdx += 2;
        const current = sim.points[Math.min(stepIdx, sim.points.length - 1)];
        drawScene(stepIdx, false);
        if (current && current.x < spec.occlusion_x && stepIdx < sim.points.length - 1) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          setPhase('aiming');
        }
      };
      rafRef.current = requestAnimationFrame(animate);
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    } else {
      drawScene(sim.points.length - 1, phase === 'reveal');
    }
  }, [phase, spec, guessY, sim]);

  const startStandalone = async () => {
    soundEngine.tick(720);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    setSpec(generateTrackSpec());
    setGuessY(0.5);
    setScore(null);
    setPhase('flying');
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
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

    if (isDaily && onDailyAnswer) {
      onDailyAnswer(guessY);
      return;
    }

    setPhase('reveal');
    const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
    window.setTimeout(() => {
      onComplete?.({
        rawValue: pts,
        durationMs,
        metadata: { guess_y: guessY, actual_y: sim.impactY },
      });
    }, 1500);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-5 sm:p-7 min-h-[380px] flex flex-col justify-between">
        {phase === 'idle' ? (
          <div className="my-auto text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Navigation className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Ghost Trajectory</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Track the projectile as it enters the occlusion blackout zone, then mark where it strikes the right wall.
            </p>
            <button
              type="button"
              onClick={() => void startStandalone()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Launch Projectile
            </button>
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              width={640}
              height={280}
              onPointerDown={handleCanvasMove}
              onPointerMove={(e) => e.buttons === 1 && handleCanvasMove(e)}
              className="w-full h-[265px] rounded-xl bg-black/50 border border-white/[0.06] cursor-crosshair touch-none"
            />

            {phase === 'flying' && (
              <div className="pt-4 text-center text-sm text-cyan-300 font-medium">
                Observing launch vector...
              </div>
            )}

            {phase === 'aiming' && (
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Click or drag canvas vertically to position yellow marker</span>
                  <span className="font-mono-tabular text-amber-300">{(guessY * 100).toFixed(1)}%</span>
                </div>
                <button
                  type="button"
                  onClick={lockPrediction}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Lock Impact Coordinate
                </button>
              </div>
            )}

            {phase === 'reveal' && score !== null && (
              <div className="pt-4 text-center text-xs font-mono-tabular text-slate-300">
                <span className="text-amber-300">Your Marker: {(guessY * 100).toFixed(1)}%</span> •{' '}
                <span className="text-emerald-300">True Impact: {(sim.impactY * 100).toFixed(1)}%</span> •{' '}
                <span className="text-white font-bold">{score.toFixed(1)} pts</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
