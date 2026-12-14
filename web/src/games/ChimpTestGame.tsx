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
    soundEngine.tick(760);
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
        window.setTimeout(() => spawnRound(nextCount), 320);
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
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-zinc-400">
          Numbers Active:{' '}
          <span className="font-mono-tabular text-violet-300 font-bold text-sm">{count}</span>
        </span>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < 3 - strikes ? 'text-rose-400 fill-rose-400' : 'text-zinc-700'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-5 sm:p-7 min-h-[410px] flex flex-col justify-center">
        {phase === 'idle' ? (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
              <Brain className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Primate Recall</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                Tap nodes in ascending order (<span className="text-white font-semibold">1, 2, 3...</span>).
                All remaining nodes snap hidden the instant you tap <span className="text-violet-300 font-semibold">1</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-7 py-3 rounded-xl bg-violet-400 text-zinc-950 font-bold text-sm shadow-lg shadow-violet-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Launch Chimp Grid
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-8 gap-2 sm:gap-2.5 max-w-2xl mx-auto w-full">
            {Array.from({ length: COLS * ROWS }).map((_, idx) => {
              const num = cells.get(idx);
              if (!num) {
                return <div key={idx} className="aspect-square rounded-2xl border border-white/[0.025]" />;
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={() => handleCellClick(idx)}
                  className={`aspect-square rounded-2xl border-2 font-mono-tabular font-extrabold text-lg sm:text-xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    masked
                      ? 'bg-zinc-100 border-white text-transparent shadow-[0_0_24px_rgba(255,255,255,0.28)] hover:scale-95'
                      : 'bg-violet-500/20 border-violet-300/70 text-white hover:bg-violet-500/35 shadow-[0_0_18px_rgba(157,107,255,0.2)]'
                  }`}
                >
                  {masked ? '•' : num}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
