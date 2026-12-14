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
  const [memProgress, setMemProgress] = useState(100);

  const runStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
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
    setMemProgress(100);

    const viewMs = Math.max(1150, 1650 - lvl * 18);
    const startAt = performance.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = (now: number) => {
      const pct = Math.max(0, 100 - ((now - startAt) / viewMs) * 100);
      setMemProgress(pct);
      if (now - startAt < viewMs) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setPhase('recall');
    }, viewMs);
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
        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/20 text-[#FFF6E5] font-bold">
            Level <span className="font-mono-tabular text-[#FF73E6] font-extrabold text-sm">{level}</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-[#FF73E6] border-2 border-[#0E0D0B] text-[#0E0D0B] font-mono-tabular font-extrabold text-[11px]">
            {gridSize}×{gridSize} · {targets.size || 3} tiles
          </span>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < lives ? 'text-[#FF4D2E] fill-[#FF4D2E]' : 'text-[#FFF6E5]/20'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-8 flex flex-col items-center justify-center min-h-[470px] relative overflow-hidden">
        {phase === 'idle' ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FF73E6] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] rotate-3 flex items-center justify-center text-[#0E0D0B]">
              <Eye className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Visual Memory</h3>
              <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
                Watch the 3D keycaps flip open, memorize their shape, then punch back every matching tile.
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
            <div className="w-full max-w-[370px] space-y-2 text-center">
              <div className="h-6 flex items-center justify-center">
                {phase === 'clear' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#3DFFAE] border-2 border-[#0E0D0B] text-[#0E0D0B] text-xs font-extrabold animate-pop-in">
                    <Sparkles className="w-3.5 h-3.5" /> LEVEL CLEAR!
                  </span>
                ) : (
                  <span className="text-xs font-mono-tabular font-bold uppercase tracking-[0.2em] text-[#FFF6E5]/70">
                    {phase === 'memorize' ? 'Memorize Pattern...' : `Find ${targets.size - picked.size} Remaining`}
                  </span>
                )}
              </div>
              <div className="h-1.5 rounded-full bg-[#0E0D0B] overflow-hidden border border-[#FFF6E5]/15">
                <div
                  className="h-full bg-[#D9FF00] transition-none"
                  style={{ width: phase === 'memorize' ? `${memProgress}%` : phase === 'clear' ? '100%' : '0%' }}
                />
              </div>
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
                    className={`relative rounded-2xl cursor-pointer focus:outline-none ${
                      isMiss ? 'animate-shake' : ''
                    }`}
                  >
                    <div
                      className={`flip-card-inner ${flipped ? 'is-flipped' : ''}`}
                      style={{
                        transitionDelay: phase === 'memorize' ? `${idx * 14}ms` : '0ms',
                      }}
                    >
                      {/* Front Face (Tactile Ink Keycap / Coral Miss) */}
                      <div
                        className={`flip-face rounded-2xl border-[2.5px] border-[#0E0D0B] flex items-center justify-center transition-colors ${
                          isMiss
                            ? 'bg-[#FF4D2E] shadow-[inset_0_-3px_0_rgba(0,0,0,0.3)]'
                            : 'bg-[#26221C] hover:bg-[#332E26] shadow-[inset_0_-3px_0_rgba(0,0,0,0.55)]'
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isMiss ? 'bg-[#FFF6E5]' : 'bg-[#FFF6E5]/15'
                          }`}
                        />
                      </div>

                      {/* Back Face (Acid-Lime Pop Sticker Tile) */}
                      <div className="flip-face flip-face-back rounded-2xl border-[2.5px] border-[#0E0D0B] bg-[#D9FF00] shadow-[inset_0_-3px_0_rgba(14,13,11,0.22)] flex items-center justify-center">
                        <span className="w-3.5 h-3.5 rotate-45 rounded-[3px] bg-[#FF73E6] border-2 border-[#0E0D0B]" />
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
