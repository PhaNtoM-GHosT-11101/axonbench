import { useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

const TARGET_TOTAL = 30;

export function AimTrainerGame({ onBeginRun, onComplete }: Props) {
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(TARGET_TOTAL);
  const [misses, setMisses] = useState(0);
  const [target, setTarget] = useState({ x: 50, y: 50 });

  const lastHitRef = useRef<number>(0);
  const runStartRef = useRef<number>(0);
  const hitTimesRef = useRef<number[]>([]);

  const spawnTarget = (prevX: number, prevY: number) => {
    let nx = 10 + Math.random() * 80;
    let ny = 14 + Math.random() * 72;
    for (let i = 0; i < 8; i++) {
      if (Math.hypot(nx - prevX, ny - prevY) > 20) break;
      nx = 10 + Math.random() * 80;
      ny = 14 + Math.random() * 72;
    }
    setTarget({ x: nx, y: ny });
  };

  const handleStart = async () => {
    soundEngine.tick(760);
    hitTimesRef.current = [];
    setMisses(0);
    setRemaining(TARGET_TOTAL);
    await onBeginRun();
    const now = performance.now();
    runStartRef.current = now;
    lastHitRef.current = now;
    spawnTarget(50, 50);
    setStarted(true);
  };

  const handleHit = (e: React.PointerEvent) => {
    e.stopPropagation();
    const now = performance.now();
    const delta = now - lastHitRef.current;
    lastHitRef.current = now;
    hitTimesRef.current.push(delta);

    const nextRemaining = remaining - 1;
    soundEngine.hit(TARGET_TOTAL - nextRemaining);
    setRemaining(nextRemaining);

    if (nextRemaining <= 0) {
      const hits = hitTimesRef.current;
      const mean = hits.reduce((a, b) => a + b, 0) / hits.length;
      const durationMs = Math.max(4600, Math.round(now - runStartRef.current));
      const accuracy = Math.round((TARGET_TOTAL / (TARGET_TOTAL + misses)) * 1000) / 10;
      onComplete({
        rawValue: Math.round(mean * 10) / 10,
        durationMs,
        metadata: { targets: TARGET_TOTAL, misses, accuracy_pct: accuracy },
      });
    } else {
      spawnTarget(target.x, target.y);
    }
  };

  const handleMiss = () => {
    if (!started) return;
    soundEngine.error();
    setMisses((m) => m + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Remaining:{' '}
          <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{remaining}</span> / {TARGET_TOTAL}
        </span>
        <span>
          Misses: <span className="font-mono-tabular text-rose-400 font-bold">{misses}</span>
        </span>
      </div>

      <div
        onPointerDown={handleMiss}
        className="relative w-full h-[410px] rounded-2xl border border-white/10 bg-[#0B101D] overflow-hidden select-none cursor-crosshair"
      >
        {!started ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Crosshair className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Precision Aim Arena</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Acquire and click <span className="text-cyan-300 font-semibold">30 consecutive targets</span> as fast as
              possible. Tracks average milliseconds per acquisition.
            </p>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                void handleStart();
              }}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Launch 30 Targets
            </button>
          </div>
        ) : (
          <button
            type="button"
            onPointerDown={handleHit}
            style={{ left: `${target.x}%`, top: `${target.y}%` }}
            aria-label="Aim target"
            className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full flex items-center justify-center group cursor-crosshair focus:outline-none"
          >
            <span className="absolute inset-0 rounded-full bg-cyan-400/20 border-2 border-cyan-300 group-active:scale-90 transition-transform" />
            <span className="w-8 h-8 rounded-full border-2 border-white/80 bg-cyan-400/40" />
            <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_#fff]" />
          </button>
        )}
      </div>
    </div>
  );
}
