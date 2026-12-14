import { useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { FxLayer, prepareCanvas } from '../lib/fx';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

const TARGET_TOTAL = 30;
const TARGET_RADIUS = 28;

export function AimTrainerGame({ onBeginRun, onComplete }: Props) {
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(TARGET_TOTAL);
  const [combo, setCombo] = useState(0);
  const [misses, setMisses] = useState(0);
  const [avgMs, setAvgMs] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 720, h: 420 });

  const fxRef = useRef(new FxLayer());
  const targetRef = useRef({ x: 360, y: 210, prevX: 360, prevY: 210, spawnedAt: 0 });
  const runStartRef = useRef(0);
  const lastHitRef = useRef(0);
  const hitTimesRef = useRef<number[]>([]);
  const remainingRef = useRef(TARGET_TOTAL);
  const comboRef = useRef(0);
  const missesRef = useRef(0);
  const trailAlphaRef = useRef(0);

  const spawnNextTarget = (fromX: number, fromY: number) => {
    const { w, h } = sizeRef.current;
    const pad = 54;
    let nx = pad + Math.random() * Math.max(100, w - pad * 2);
    let ny = pad + Math.random() * Math.max(100, h - pad * 2);
    for (let i = 0; i < 10; i++) {
      if (Math.hypot(nx - fromX, ny - fromY) > 130) break;
      nx = pad + Math.random() * Math.max(100, w - pad * 2);
      ny = pad + Math.random() * Math.max(100, h - pad * 2);
    }
    targetRef.current = {
      x: nx,
      y: ny,
      prevX: fromX,
      prevY: fromY,
      spawnedAt: performance.now(),
    };
    trailAlphaRef.current = 0.85;
  };

  useEffect(() => {
    const updateSize = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      if (rect.width > 100) {
        sizeRef.current = { w: rect.width, h: 430 };
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!started) return;
    let rafId = 0;
    let lastFrame = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const { w, h } = sizeRef.current;
        const ctx = prepareCanvas(canvas, w, h);
        if (ctx) {
          ctx.clearRect(0, 0, w, h);

          // Subtle radial arena grid dots
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          for (let gx = 32; gx < w; gx += 44) {
            for (let gy = 32; gy < h; gy += 44) {
              ctx.fillRect(gx, gy, 1.5, 1.5);
            }
          }

          // Fading laser tether between consecutive targets
          const t = targetRef.current;
          if (trailAlphaRef.current > 0.02) {
            trailAlphaRef.current = Math.max(0, trailAlphaRef.current - dt * 2.4);
            ctx.save();
            ctx.strokeStyle = `rgba(6, 229, 255, ${trailAlphaRef.current * 0.45})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(t.prevX, t.prevY);
            ctx.lineTo(t.x, t.y);
            ctx.stroke();
            ctx.restore();
          }

          // Active kinetic target with pop-in & shrinking approach ring
          const age = (now - t.spawnedAt) / 1000;
          const popScale = Math.min(1, 0.35 + age * 8.5);
          const approachR = TARGET_RADIUS + Math.max(0, 26 - age * 52);

          // Outer approach timing halo
          ctx.save();
          ctx.strokeStyle = 'rgba(6, 229, 255, 0.45)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(t.x, t.y, approachR, 0, Math.PI * 2);
          ctx.stroke();

          // Glowing target orb
          const r = TARGET_RADIUS * popScale;
          const grad = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, r);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.35, '#06E5FF');
          grad.addColorStop(1, 'rgba(6, 229, 255, 0.16)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Particles & labels
          fxRef.current.stepAndDraw(ctx, dt);
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [started]);

  const startRange = async () => {
    soundEngine.tick(760);
    hitTimesRef.current = [];
    remainingRef.current = TARGET_TOTAL;
    comboRef.current = 0;
    missesRef.current = 0;
    setRemaining(TARGET_TOTAL);
    setCombo(0);
    setMisses(0);
    setAvgMs(null);
    fxRef.current = new FxLayer();

    await onBeginRun();
    const now = performance.now();
    runStartRef.current = now;
    lastHitRef.current = now;
    const { w, h } = sizeRef.current;
    spawnNextTarget(w / 2, h / 2);
    setStarted(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!started || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const t = targetRef.current;
    const dist = Math.hypot(px - t.x, py - t.y);

    if (dist <= TARGET_RADIUS + 8) {
      const now = performance.now();
      const splitMs = now - lastHitRef.current;
      lastHitRef.current = now;
      hitTimesRef.current.push(splitMs);

      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      const nextLeft = remainingRef.current - 1;
      remainingRef.current = nextLeft;
      setRemaining(nextLeft);

      const runningMean =
        hitTimesRef.current.reduce((a, b) => a + b, 0) / hitTimesRef.current.length;
      setAvgMs(Math.round(runningMean));

      soundEngine.hit(nextCombo);
      fxRef.current.burst(t.x, t.y, nextCombo >= 10 ? '#00E59B' : '#06E5FF', 16, 260);
      fxRef.current.ring(t.x, t.y, '#06E5FF', 64);
      fxRef.current.popLabel(t.x, t.y - 18, `${Math.round(splitMs)}ms`, '#FFFFFF');

      if (nextLeft <= 0) {
        const durationMs = Math.max(4600, Math.round(now - runStartRef.current));
        const acc =
          Math.round((TARGET_TOTAL / (TARGET_TOTAL + missesRef.current)) * 1000) / 10;
        onComplete({
          rawValue: Math.round(runningMean * 10) / 10,
          durationMs,
          metadata: {
            targets: TARGET_TOTAL,
            misses: missesRef.current,
            accuracy_pct: acc,
          },
        });
      } else {
        spawnNextTarget(t.x, t.y);
      }
    } else {
      soundEngine.error();
      comboRef.current = 0;
      missesRef.current += 1;
      setCombo(0);
      setMisses(missesRef.current);
      fxRef.current.ring(px, py, '#FB7185', 38);
      fxRef.current.popLabel(px, py - 12, 'MISS', '#FB7185');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <div className="flex items-center gap-4">
          <span className="text-zinc-400">
            Targets:{' '}
            <span className="font-mono-tabular font-bold text-white text-sm">{remaining}</span> / {TARGET_TOTAL}
          </span>
          {avgMs !== null && (
            <span className="text-zinc-400">
              Pace: <span className="font-mono-tabular font-bold text-cyan-300">{avgMs}ms</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          {combo >= 3 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono-tabular font-bold">
              STREAK x{combo}
            </span>
          )}
          <span className="text-zinc-400">
            Misses: <span className="font-mono-tabular font-bold text-rose-400">{misses}</span>
          </span>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="relative w-full h-[430px] rounded-3xl arena-stage overflow-hidden select-none"
      >
        {!started ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
              <Crosshair className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Kinetic Aim Range</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                30 luminous targets with shrinking approach rings. Snap accurately—streaks multiply speed feedback.
              </p>
            </div>
            <button
              type="button"
              onPointerDown={() => void startRange()}
              className="px-7 py-3 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-sm shadow-lg shadow-cyan-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Enter Target Range
            </button>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            style={{ width: '100%', height: '430px' }}
            className="block cursor-crosshair touch-none"
          />
        )}
      </div>
    </div>
  );
}
