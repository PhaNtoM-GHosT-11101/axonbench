import { useRef, useState } from 'react';
import { Brain, Heart } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

const COLS = 8;
const ROWS = 5;

export function ChimpTestGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'playing'>('idle');
  const [count, setCount] = useState(4);
  const [strikes, setStrikes] = useState(0);
  const [cells, setCells] = useState<Map<number, number>>(new Map());
  const [nextExpected, setNextExpected] = useState(1);
  const [masked, setMasked] = useState(false);

  const runStartRef = useRef<number>(0);

  const spawnRound = (n: number) => {
    const total = COLS * ROWS;
    const positions = new Set<number>();
    while (positions.size < n) {
      positions.add(Math.floor(Math.random() * total));
    }
    const map = new Map<number, number>();
    let num = 1;
    positions.forEach((cellIdx) => {
      map.set(cellIdx, num++);
    });
    setCells(map);
    setNextExpected(1);
    setMasked(false);
  };

  const startGame = async () => {
    soundEngine.tick(720);
    await onBeginRun();
    runStartRef.current = performance.now();
    setCount(4);
    setStrikes(0);
    setPhase('playing');
    spawnRound(4);
  };

  const handleCellClick = (cellIdx: number) => {
    const num = cells.get(cellIdx);
    if (!num) return;

    if (num === nextExpected) {
      soundEngine.chime(num);
      const nextCells = new Map(cells);
      nextCells.delete(cellIdx);
      setCells(nextCells);

      if (num === 1 && nextCells.size > 0) {
        setMasked(true);
      }

      if (nextCells.size === 0) {
        const nextCount = Math.min(28, count + 1);
        setCount(nextCount);
        window.setTimeout(() => spawnRound(nextCount), 340);
      } else {
        setNextExpected(nextExpected + 1);
      }
    } else {
      soundEngine.error();
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      if (nextStrikes >= 3) {
        const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
        onComplete({
          rawValue: count,
          durationMs,
          metadata: { max_numbers: count, strikes: nextStrikes },
        });
      } else {
        window.setTimeout(() => spawnRound(count), 420);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Numbers: <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{count}</span>
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < 3 - strikes ? 'text-rose-400 fill-rose-400' : 'text-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-4 sm:p-6 min-h-[390px] flex flex-col justify-center">
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Brain className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Primate Recall (Chimp Test)</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Click the squares in ascending order (<span className="text-white font-semibold">1, 2, 3...</span>).
              After clicking <span className="text-cyan-300 font-semibold">1</span>, all other numbers vanish!
            </p>
            <button
              type="button"
              onClick={() => void startGame()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Test
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-8 gap-2 sm:gap-2.5 max-w-2xl mx-auto w-full">
            {Array.from({ length: COLS * ROWS }).map((_, idx) => {
              const num = cells.get(idx);
              if (!num) {
                return <div key={idx} className="aspect-square rounded-xl border border-white/[0.03]" />;
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={() => handleCellClick(idx)}
                  className={`aspect-square rounded-xl border-2 font-mono-tabular font-extrabold text-lg sm:text-xl flex items-center justify-center transition cursor-pointer ${
                    masked
                      ? 'bg-white border-white text-transparent shadow-[0_0_15px_rgba(255,255,255,0.2)] hover:scale-95'
                      : 'bg-cyan-500/15 border-cyan-300/70 text-white hover:bg-cyan-500/25'
                  }`}
                >
                  {masked ? '' : num}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
