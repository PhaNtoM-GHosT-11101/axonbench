import { useEffect, useRef, useState } from 'react';
import { Eye, Heart, Sparkles } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function VisualMemoryGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'memorize' | 'recall' | 'clear'>('idle');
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
    }, Math.max(1000, 1500 - lvl * 22));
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
        setPhase('clear');
        soundEngine.fanfare(false);
        window.setTimeout(() => {
          setLevel(nextLevel);
          setupLevel(nextLevel);
        }, 560);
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
          window.setTimeout(() => setupLevel(level), 540);
        }
      }
    }
  };

  const gridSize = gridSizeForLevel(level);

  return (
    <div className="space-y-4 animate-stage-enter">
      <div className="flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-3">
          <span className="text-zinc-300 font-semibold">
            Level <span className="font-mono-tabular text-[#A855F7] font-extrabold text-base">{level}</span>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/35 text-purple-200 font-mono-tabular text-[11px]">
            {gridSize}×{gridSize} · {targets.size || 3} tiles
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < lives ? 'text-[#FF3B9A] fill-[#FF3B9A]' : 'text-zinc-700'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-8 flex flex-col items-center justify-center min-h-[420px] relative overflow-hidden">
        {phase === 'idle' ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-500/20 border-2 border-purple-400/40 flex items-center justify-center text-purple-300">
              <Eye className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Visual Memory</h3>
              <p className="text-xs text-zinc-300 max-w-md mx-auto mt-1.5">
                Watch the 3D tiles ripple open, memorize their pattern, then flip every match back up.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Start Matrix
            </button>
          </div>
        ) : (
          <div className="space-y-4 w-full flex flex-col items-center">
            <div className="h-5 flex items-center justify-center">
              {phase === 'clear' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#18FFB2]/20 border border-[#18FFB2]/50 text-[#18FFB2] text-xs font-extrabold animate-pop-in">
                  <Sparkles className="w-3.5 h-3.5" /> LEVEL CLEAR!
                </span>
              ) : (
                <span className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-zinc-400">
                  {phase === 'memorize' ? 'Memorize Pattern...' : 'Flip Matching Tiles'}
                </span>
              )}
            </div>

            <div
              className="grid gap-2.5 w-full max-w-[370px] aspect-square perspective-900"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
                const showTarget = (phase === 'memorize' || phase === 'clear') && targets.has(idx);
                const isFound = picked.has(idx);
                const isMiss = wrong.has(idx);
                const flipped = showTarget || isFound;

                return (
                  <button
                    key={`${level}-${idx}`}
                    type="button"
                    disabled={phase !== 'recall'}
                    onPointerDown={() => handleTileClick(idx)}
                    className={`relative rounded-xl cursor-pointer focus:outline-none ${
                      isMiss ? 'animate-shake' : ''
                    }`}
                  >
                    <div
                      className={`flip-card-inner ${flipped ? 'is-flipped' : ''}`}
                      style={{
                        transitionDelay: phase === 'memorize' ? `${idx * 14}ms` : '0ms',
                      }}
                    >
                      {/* Front Face (Closed Slate / Miss Red) */}
                      <div
                        className={`flip-face rounded-xl border-2 flex items-center justify-center transition-colors ${
                          isMiss
                            ? 'bg-rose-500/35 border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.4)]'
                            : 'bg-[#191834] border-white/12 hover:border-white/30 shadow-[inset_0_2px_0_rgba(255,255,255,0.08)]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isMiss ? 'bg-rose-300' : 'bg-white/10'
                          }`}
                        />
                      </div>

                      {/* Back Face (Lit Glowing Maximalist Tile) */}
                      <div className="flip-face flip-face-back rounded-xl border-2 border-white bg-gradient-to-br from-[#00E5FF] via-[#8A5CFF] to-[#FF3B9A] shadow-[0_0_26px_rgba(0,229,255,0.45)] flex items-center justify-center">
                        <span className="w-3 h-3 rotate-45 rounded-[2px] bg-white/90 shadow-sm" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
