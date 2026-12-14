import { useEffect, useRef, useState } from 'react';
import { Eye, Heart } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function VisualMemoryGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'memorize' | 'recall'>('idle');
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(3);
  const [targets, setTargets] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<Set<number>>(new Set());

  const runStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const gridSizeForLevel = (lvl: number) => Math.min(7, 3 + Math.floor((lvl - 1) / 3));
  const tileCountForLevel = (lvl: number) => Math.min(24, 2 + lvl);

  const setupLevel = (lvl: number) => {
    const size = gridSizeForLevel(lvl);
    const total = size * size;
    const count = Math.min(total - 2, tileCountForLevel(lvl));
    const chosen = new Set<number>();
    while (chosen.size < count) {
      chosen.add(Math.floor(Math.random() * total));
    }
    setTargets(chosen);
    setPicked(new Set());
    setWrong(new Set());
    setPhase('memorize');

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setPhase('recall');
    }, Math.max(950, 1450 - lvl * 25));
  };

  const startGame = async () => {
    soundEngine.tick(720);
    await onBeginRun();
    runStartRef.current = performance.now();
    setLevel(1);
    setLives(3);
    setupLevel(1);
  };

  const handleTileClick = (idx: number) => {
    if (phase !== 'recall') return;
    if (picked.has(idx) || wrong.has(idx)) return;

    if (targets.has(idx)) {
      const nextPicked = new Set(picked);
      nextPicked.add(idx);
      setPicked(nextPicked);
      soundEngine.chime(nextPicked.size);

      if (nextPicked.size === targets.size) {
        const nextLevel = level + 1;
        setLevel(nextLevel);
        setPhase('memorize');
        window.setTimeout(() => setupLevel(nextLevel), 420);
      }
    } else {
      soundEngine.error();
      const nextWrong = new Set(wrong);
      nextWrong.add(idx);
      setWrong(nextWrong);

      if (nextWrong.size >= 3) {
        const nextLives = lives - 1;
        setLives(nextLives);
        if (nextLives <= 0) {
          const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
          onComplete({
            rawValue: level,
            durationMs,
            metadata: { level_reached: level },
          });
        } else {
          window.setTimeout(() => setupLevel(level), 500);
        }
      }
    }
  };

  const gridSize = gridSizeForLevel(level);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Level <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{level}</span>
          <span className="ml-2 text-slate-500">({gridSize}×{gridSize})</span>
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-8 flex flex-col items-center justify-center min-h-[390px]">
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Eye className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Grid Matrix</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Memorize the flashed spatial squares, then reconstruct the matrix before moving to larger grids.
            </p>
            <button
              type="button"
              onClick={() => void startGame()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Matrix
            </button>
          </div>
        ) : (
          <div
            className="grid gap-2 w-full max-w-[360px] aspect-square"
            style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
              const showTarget = phase === 'memorize' && targets.has(idx);
              const isFound = picked.has(idx);
              const isMiss = wrong.has(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'recall'}
                  onPointerDown={() => handleTileClick(idx)}
                  className={`rounded-xl border transition-all duration-150 cursor-pointer ${
                    showTarget || isFound
                      ? 'bg-cyan-300 border-white shadow-[0_0_20px_rgba(0,240,255,0.45)] scale-[0.98]'
                      : isMiss
                      ? 'bg-rose-500/80 border-rose-300 animate-shake'
                      : 'bg-white/[0.06] border-white/[0.09] hover:bg-white/[0.11]'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
