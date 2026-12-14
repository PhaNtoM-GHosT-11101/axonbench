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
    }, Math.max(920, 1450 - lvl * 25));
  };

  const startGame = async () => {
    soundEngine.tick(760);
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
          window.setTimeout(() => setupLevel(level), 520);
        }
      }
    }
  };

  const gridSize = gridSizeForLevel(level);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-zinc-400">
          Matrix Level <span className="font-mono-tabular text-violet-300 font-bold text-sm">{level}</span>
          <span className="ml-2 text-zinc-500">({gridSize}×{gridSize})</span>
        </span>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 transition ${
                i < lives ? 'text-rose-400 fill-rose-400' : 'text-zinc-700'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-8 flex flex-col items-center justify-center min-h-[410px] perspective-800">
        {phase === 'idle' ? (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
              <Eye className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Matrix Flip</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                3D tiles flip illuminated for a brief flash. Recall every matching square after they turn shut.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-7 py-3 rounded-xl bg-violet-400 text-zinc-950 font-bold text-sm shadow-lg shadow-violet-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Start Matrix
            </button>
          </div>
        ) : (
          <div
            className="grid gap-2.5 w-full max-w-[360px] aspect-square"
            style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
              const showTarget = phase === 'memorize' && targets.has(idx);
              const isFound = picked.has(idx);
              const isMiss = wrong.has(idx);
              const active = showTarget || isFound;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'recall'}
                  onPointerDown={() => handleTileClick(idx)}
                  style={{
                    transform: active ? 'rotateY(180deg) scale(0.98)' : 'rotateY(0deg)',
                    transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms',
                  }}
                  className={`rounded-xl border-2 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-br from-violet-400 to-cyan-300 border-white shadow-[0_0_24px_rgba(157,107,255,0.45)]'
                      : isMiss
                      ? 'bg-rose-500/80 border-rose-300 animate-shake'
                      : 'bg-white/[0.05] border-white/[0.09] hover:bg-white/[0.11]'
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
