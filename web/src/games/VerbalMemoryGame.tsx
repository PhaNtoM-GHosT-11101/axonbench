import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Flame, Heart } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { VERBAL_WORDS } from './wordBank';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function VerbalMemoryGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'playing'>('idle');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [currentWord, setCurrentWord] = useState('');
  const [cardId, setCardId] = useState(0);
  const [seenSet, setSeenSet] = useState<Set<string>>(new Set());
  const [statusGlow, setStatusGlow] = useState<'ok' | 'bad' | null>(null);
  const [shakeCount, setShakeCount] = useState(0);

  const runStartRef = useRef<number>(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const seenStampRef = useRef<HTMLSpanElement>(null);
  const newStampRef = useRef<HTMLSpanElement>(null);

  const dragActiveRef = useRef(false);
  const startXRef = useRef(0);
  const currentDxRef = useRef(0);
  const animatingExitRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const glowTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (glowTimerRef.current) window.clearTimeout(glowTimerRef.current);
    },
    []
  );

  const applyCardTransform = (dx: number, immediate = true) => {
    const card = cardRef.current;
    if (!card) return;
    card.style.transition = immediate
      ? 'none'
      : 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms ease';
    card.style.transform = `translate3d(${dx}px, ${Math.abs(dx) * 0.04}px, 0) rotate(${dx * 0.05}deg)`;
    card.style.opacity = '1';

    if (seenStampRef.current) {
      seenStampRef.current.style.opacity = String(Math.min(1, Math.max(0, -dx / 70)));
    }
    if (newStampRef.current) {
      newStampRef.current.style.opacity = String(Math.min(1, Math.max(0, dx / 70)));
    }
  };

  const pickNextWord = useCallback((seen: Set<string>, prevWord: string) => {
    const canShowSeen = seen.size >= 2 && Math.random() < 0.44;
    if (canShowSeen) {
      const seenArr = Array.from(seen).filter((w) => w !== prevWord);
      if (seenArr.length > 0) {
        return seenArr[Math.floor(Math.random() * seenArr.length)];
      }
    }
    const unseen = VERBAL_WORDS.filter((w) => !seen.has(w) && w !== prevWord);
    if (unseen.length > 0) {
      return unseen[Math.floor(Math.random() * unseen.length)];
    }
    return VERBAL_WORDS[Math.floor(Math.random() * VERBAL_WORDS.length)];
  }, []);

  const startGame = async () => {
    soundEngine.tick(760);
    await onBeginRun();
    runStartRef.current = performance.now();
    const fresh = new Set<string>();
    const first = pickNextWord(fresh, '');
    animatingExitRef.current = false;
    currentDxRef.current = 0;
    setSeenSet(fresh);
    setCurrentWord(first);
    setCardId((c) => c + 1);
    setScore(0);
    setLives(3);
    setStatusGlow(null);
    setPhase('playing');
  };

  const commitAnswer = useCallback(
    (choice: 'seen' | 'new') => {
      if (phase !== 'playing' || animatingExitRef.current) return;
      animatingExitRef.current = true;

      const alreadySeen = seenSet.has(currentWord);
      const correct = (choice === 'seen' && alreadySeen) || (choice === 'new' && !alreadySeen);
      const nextSeen = new Set(seenSet);
      nextSeen.add(currentWord);

      if (correct) {
        soundEngine.swipe(choice === 'seen' ? 'left' : 'right');
        setStatusGlow('ok');
      } else {
        soundEngine.error();
        setStatusGlow('bad');
        setShakeCount((s) => s + 1);
      }

      if (glowTimerRef.current) window.clearTimeout(glowTimerRef.current);
      glowTimerRef.current = window.setTimeout(() => setStatusGlow(null), 220);

      // Smooth GPU card fly-off without React drag lag
      const card = cardRef.current;
      if (card) {
        const flyX = choice === 'seen' ? -280 : 280;
        card.style.transition = 'transform 150ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease';
        card.style.transform = `translate3d(${flyX}px, 16px, 0) rotate(${choice === 'seen' ? -13 : 13}deg)`;
        card.style.opacity = '0';
      }

      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = window.setTimeout(() => {
        animatingExitRef.current = false;
        currentDxRef.current = 0;
        setSeenSet(nextSeen);

        if (correct) {
          setScore((prev) => prev + 1);
          setCurrentWord(pickNextWord(nextSeen, currentWord));
          setCardId((c) => c + 1);
        } else {
          const nextLives = lives - 1;
          setLives(nextLives);
          if (nextLives <= 0) {
            const durationMs = Math.max(2100, Math.round(performance.now() - runStartRef.current));
            onComplete({
              rawValue: score,
              durationMs,
              metadata: { words_seen: nextSeen.size, score },
            });
          } else {
            setCurrentWord(pickNextWord(nextSeen, currentWord));
            setCardId((c) => c + 1);
          }
        }
      }, 145);
    },
    [phase, seenSet, currentWord, score, lives, pickNextWord, onComplete]
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowLeft') {
        e.preventDefault();
        commitAnswer('seen');
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
        e.preventDefault();
        commitAnswer('new');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, commitAnswer]);

  return (
    <div className="space-y-4 animate-stage-enter">
      <div className="flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-3">
          <span className="text-zinc-300 font-semibold">
            Streak: <span className="font-mono-tabular text-[#FFD600] font-extrabold text-base">{score}</span>
          </span>
          {score >= 10 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FF3B9A] to-[#FFD600] text-zinc-950 font-extrabold text-[11px]">
              <Flame className="w-3 h-3 fill-zinc-950" /> x{score} FIRE
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 transition-transform ${
                i < lives ? 'text-[#FF3B9A] fill-[#FF3B9A]' : 'text-zinc-700 scale-90'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[420px] flex flex-col items-center justify-center overflow-hidden">
        {phase === 'idle' ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-yellow-400/15 border-2 border-yellow-400/40 flex items-center justify-center text-[#FFD600]">
              <BookOpen className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Verbal Memory</h3>
              <p className="text-xs text-zinc-300 max-w-md mx-auto mt-1.5">
                Swipe cards <span className="text-[#FF3B9A] font-bold">← SEEN</span> or{' '}
                <span className="text-[#18FFB2] font-bold">NEW →</span> (or press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular">S</kbd> /{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular">N</kbd>).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Deal Word Deck
            </button>
          </div>
        ) : (
          <div
            key={shakeCount}
            className={`w-full max-w-md space-y-7 flex flex-col items-center ${
              shakeCount > 0 && statusGlow === 'bad' ? 'animate-shake' : ''
            }`}
          >
            <div className="relative w-full h-52 flex items-center justify-center">
              {/* Stacked deck shadow cards */}
              <div className="absolute w-[88%] h-44 rounded-3xl bg-[#1A1633] border border-white/10 translate-y-4 scale-92 opacity-55" />
              <div className="absolute w-[94%] h-44 rounded-3xl bg-[#1D193A] border border-white/12 translate-y-2 scale-96 opacity-80" />

              {/* Active smooth GPU-driven card */}
              <div
                key={cardId}
                ref={cardRef}
                onPointerDown={(e) => {
                  if (animatingExitRef.current) return;
                  dragActiveRef.current = true;
                  startXRef.current = e.clientX;
                  currentDxRef.current = 0;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!dragActiveRef.current || animatingExitRef.current) return;
                  const dx = e.clientX - startXRef.current;
                  currentDxRef.current = dx;
                  applyCardTransform(dx, true);
                }}
                onPointerUp={() => {
                  if (!dragActiveRef.current) return;
                  dragActiveRef.current = false;
                  const dx = currentDxRef.current;
                  if (dx < -65) commitAnswer('seen');
                  else if (dx > 65) commitAnswer('new');
                  else applyCardTransform(0, false);
                }}
                onPointerCancel={() => {
                  dragActiveRef.current = false;
                  applyCardTransform(0, false);
                }}
                className={`relative w-full h-46 rounded-3xl border-2 flex items-center justify-center select-none cursor-grab active:cursor-grabbing touch-none will-change-transform animate-pop-in ${
                  statusGlow === 'bad'
                    ? 'bg-[#2A1020] border-[#FF3B9A] shadow-[0_16px_44px_rgba(255,59,154,0.3)]'
                    : statusGlow === 'ok'
                    ? 'bg-[#102924] border-[#18FFB2] shadow-[0_16px_44px_rgba(24,255,178,0.28)]'
                    : 'bg-gradient-to-br from-[#231F45] to-[#141328] border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.65)]'
                }`}
              >
                <span
                  ref={seenStampRef}
                  style={{ opacity: 0 }}
                  className="pointer-events-none absolute top-4 left-4 px-3 py-1 rounded-xl border-2 border-[#FF3B9A] bg-[#FF3B9A]/15 text-[#FF3B9A] font-display font-extrabold text-xs tracking-widest -rotate-12"
                >
                  SEEN
                </span>
                <span
                  ref={newStampRef}
                  style={{ opacity: 0 }}
                  className="pointer-events-none absolute top-4 right-4 px-3 py-1 rounded-xl border-2 border-[#18FFB2] bg-[#18FFB2]/15 text-[#18FFB2] font-display font-extrabold text-xs tracking-widest rotate-12"
                >
                  NEW
                </span>

                <div className="text-4xl sm:text-5xl font-display font-extrabold text-white tracking-tight px-4 text-center">
                  {currentWord}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full">
              <button
                type="button"
                onClick={() => commitAnswer('seen')}
                className="py-3.5 rounded-2xl bg-[#FF3B9A]/15 border-2 border-[#FF3B9A]/50 border-b-4 border-b-[#FF3B9A]/70 hover:bg-[#FF3B9A]/25 active:translate-y-0.5 text-pink-200 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" /> SEEN <span className="text-xs opacity-65">[S]</span>
              </button>
              <button
                type="button"
                onClick={() => commitAnswer('new')}
                className="py-3.5 rounded-2xl bg-[#18FFB2]/15 border-2 border-[#18FFB2]/50 border-b-4 border-b-[#18FFB2]/70 hover:bg-[#18FFB2]/25 active:translate-y-0.5 text-emerald-200 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                NEW <span className="text-xs opacity-65">[N]</span> <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
