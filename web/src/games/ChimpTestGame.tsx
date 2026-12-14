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
  const [mistakeCell, setMistakeCell] = useState<number | null>(null);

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
    setMistakeCell(null);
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
    if (mistakeCell !== null) return;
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
      setMistakeCell(cellIdx);
      setMasked(false);
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      window.setTimeout(() => {
        if (nextStrikes >= 3) {
          const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
          onComplete({
            rawValue: count,
            durationMs,
            metadata: { max_numbers: count, strikes: nextStrikes },
          });
        } else {
          spawnRound(count);
        }
      }, 650);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="px-3 py-1 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15 text-[#FFF6E5] font-bold">
          Numbers Active:{' '}
          <span className="font-mono-tabular text-[#D9FF00] font-extrabold text-sm">{count}</span>
        </span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < 3 - strikes ? 'text-[#FF4D2E] fill-[#FF4D2E]' : 'text-[#FFF6E5]/20'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-5 sm:p-7 min-h-[410px] flex flex-col justify-center animate-stage-enter">
        {phase === 'idle' ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#8F4FFF] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] -rotate-3 flex items-center justify-center text-[#FFF6E5]">
              <Brain className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Chimp Test</h3>
              <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
                Tap squares in ascending order (<span className="text-[#D9FF00] font-extrabold">1, 2, 3...</span>).
                Remaining blocks hide the instant you tap 1.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Start Chimp Test
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2 sm:gap-2.5 max-w-2xl mx-auto w-full">
            {Array.from({ length: COLS * ROWS }).map((_, idx) => {
              const num = cells.get(idx);
              if (!num) {
                return <div key={idx} className="aspect-square rounded-2xl border border-[#FFF6E5]/[0.05]" />;
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={() => handleCellClick(idx)}
                  className={`aspect-square rounded-2xl border-[2.5px] border-[#0E0D0B] font-mono-tabular font-extrabold text-lg sm:text-xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    mistakeCell === idx
                      ? 'bg-[#FF4D2E] text-[#FFF6E5] animate-shake shadow-[3px_3px_0px_#0E0D0B]'
                      : mistakeCell !== null && num === nextExpected
                      ? 'bg-[#D9FF00] text-[#0E0D0B] shadow-[3px_3px_0px_#0E0D0B]'
                      : masked
                      ? 'bg-[#FFF6E5] text-[#FFF6E5] shadow-[3px_3px_0px_#D9FF00] hover:scale-95'
                      : 'bg-[#8F4FFF] text-[#FFF6E5] shadow-[3px_3px_0px_#D9FF00] hover:bg-[#D9FF00] hover:text-[#0E0D0B]'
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
