import { useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { FxLayer, prepareCanvas } from '../lib/fx';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

type AimMode = 'classic' | 'micro' | 'moving';
const TARGET_TOTAL = 30;

export function AimTrainerGame({ onBeginRun, onComplete }: Props) {
  const [mode, setMode] = useState<AimMode>('classic');
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(TARGET_TOTAL);
  const [combo, setCombo] = useState(0);
  const [misses, setMisses] = useState(0);
  const [avgMs, setAvgMs] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 720, h: 430 });

  const fxRef = useRef(new FxLayer());
  const targetRef = useRef({
    x: 360,
    y: 215,
    vx: 0,
    vy: 0,
    prevX: 360,
    prevY: 215,
    spawnedAt: 0,
  });
  const modeRef = useRef<AimMode>('classic');
  const runStartRef = useRef(0);
  const lastHitRef = useRef(0);
  const hitTimesRef = useRef<number[]>([]);
  const remainingRef = useRef(TARGET_TOTAL);
  const comboRef = useRef(0);
  const missesRef = useRef(0);
  const trailAlphaRef = useRef(0);

  modeRef.current = mode;
  const targetRadius = mode === 'micro' ? 17 : 27;

  const spawnNextTarget = (fromX: number, fromY: number) => {
    const { w, h } = sizeRef.current;
    const pad = 56;
    let nx = pad + Math.random() * Math.max(100, w - pad * 2);
    let ny = pad + Math.random() * Math.max(100, h - pad * 2);
    for (let i = 0; i < 10; i++) {
      if (Math.hypot(nx - fromX, ny - fromY) > 130) break;
      nx = pad + Math.random() * Math.max(100, w - pad * 2);
      ny = pad + Math.random() * Math.max(100, h - pad * 2);
    }
    const ang = Math.random() * Math.PI * 2;
    const speed = modeRef.current === 'moving' ? 145 : 0;
    targetRef.current = {
      x: nx,
      y: ny,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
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

          // Move target in moving-targets mode
          const t = targetRef.current;
          const rad = modeRef.current === 'micro' ? 17 : 27;
          if (t.vx !== 0 || t.vy !== 0) {
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            if (t.x < rad + 16 || t.x > w - rad - 16) t.vx *= -1;
            if (t.y < rad + 16 || t.y > h - rad - 16) t.vy *= -1;
          }

          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          for (let gx = 32; gx < w; gx += 44) {
            for (let gy = 32; gy < h; gy += 44) {
              ctx.fillRect(gx, gy, 1.5, 1.5);
            }
          }

          if (trailAlphaRef.current > 0.02) {
            trailAlphaRef.current = Math.max(0, trailAlphaRef.current - dt * 2.5);
            ctx.save();
            ctx.strokeStyle = `rgba(40, 220, 255, ${trailAlphaRef.current * 0.45})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(t.prevX, t.prevY);
            ctx.lineTo(t.x, t.y);
            ctx.stroke();
            ctx.restore();
          }

          const age = (now - t.spawnedAt) / 1000;
          const popScale = Math.min(1, 0.35 + age * 8.5);
          const approachR = rad + Math.max(0, 24 - age * 48);

          ctx.save();
          ctx.strokeStyle = 'rgba(40, 220, 255, 0.45)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(t.x, t.y, approachR, 0, Math.PI * 2);
          ctx.stroke();

          const r = rad * popScale;
          const grad = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, r);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.38, '#28DCFF');
          grad.addColorStop(1, 'rgba(40, 220, 255, 0.16)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();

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

    if (dist <= targetRadius + 8) {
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
      fxRef.current.burst(t.x, t.y, nextCombo >= 10 ? '#34F5C5' : '#28DCFF', 16, 260);
      fxRef.current.ring(t.x, t.y, '#28DCFF', 62);
      fxRef.current.popLabel(t.x, t.y - 18, `${Math.round(splitMs)}ms`, '#FFFFFF');

      if (nextLeft <= 0) {
        const durationMs = Math.max(4600, Math.round(now - runStartRef.current));
        const acc =
          Math.round((TARGET_TOTAL / (TARGET_TOTAL + missesRef.current)) * 1000) / 10;
        onComplete({
          rawValue: Math.round(runningMean * 10) / 10,
          durationMs,
          metadata: {
            mode,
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
      fxRef.current.ring(px, py, '#FB7185', 36);
      fxRef.current.popLabel(px, py - 12, 'MISS', '#FB7185');
    }
  };

  return (
    <div className="space-y-4 animate-stage-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <div className="flex items-center gap-4">
          <span className="text-zinc-400">
            Targets:{' '}
            <span className="font-mono-tabular font-bold text-white text-sm">{remaining}</span> / {TARGET_TOTAL}
          </span>
          {avgMs !== null && (
            <span className="text-zinc-400">
              Pace: <span className="font-mono-tabular font-bold text-[#28DCFF]">{avgMs}ms</span>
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
        className="relative w-full h-[430px] rounded-2xl arena-stage overflow-hidden select-none"
      >
        {!started ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#28DCFF]/10 border border-[#28DCFF]/30 flex items-center justify-center text-[#28DCFF]">
              <Crosshair className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-display font-bold text-2xl text-white">Aim Trainer</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
                30 dynamic targets on a 120Hz particle arena. Select a range mode below.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(
                [
                  ['classic', 'Classic'],
                  ['micro', 'Micro Precision'],
                  ['moving', 'Moving Targets'],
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
              onPointerDown={() => void startRange()}
              className="px-7 py-3 btn-primary text-xs cursor-pointer"
            >
              Launch 30 Targets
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
