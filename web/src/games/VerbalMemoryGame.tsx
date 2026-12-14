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
  const [seenSet, setSeenSet] = useState<Set<string>>(new Set());
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [flashResult, setFlashResult] = useState<'ok' | 'bad' | null>(null);

  const runStartRef = useRef<number>(0);
  const pointerStartXRef = useRef<number>(0);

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
    setSeenSet(fresh);
    setCurrentWord(first);
    setScore(0);
    setLives(3);
    setDragX(0);
    setPhase('playing');
  };

  const commitAnswer = useCallback(
    (choice: 'seen' | 'new') => {
      if (phase !== 'playing') return;
      const alreadySeen = seenSet.has(currentWord);
      const correct = (choice === 'seen' && alreadySeen) || (choice === 'new' && !alreadySeen);

      const nextSeen = new Set(seenSet);
      nextSeen.add(currentWord);
      setSeenSet(nextSeen);
      setDragX(0);

      if (correct) {
        const nextScore = score + 1;
        soundEngine.swipe(choice === 'seen' ? 'left' : 'right');
        setFlashResult('ok');
        setScore(nextScore);
        setCurrentWord(pickNextWord(nextSeen, currentWord));
        window.setTimeout(() => setFlashResult(null), 180);
      } else {
        soundEngine.error();
        setFlashResult('bad');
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
          window.setTimeout(() => setFlashResult(null), 260);
        }
      }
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

  const seenOpacity = Math.min(1, Math.max(0, -dragX / 75));
  const newOpacity = Math.min(1, Math.max(0, dragX / 75));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-3">
          <span className="text-zinc-400">
            Streak: <span className="font-mono-tabular text-amber-300 font-bold text-sm">{score}</span>
          </span>
          {score >= 10 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 font-bold">
              <Flame className="w-3 h-3" /> HOT
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${i < lives ? 'text-rose-400 fill-rose-400' : 'text-zinc-700'}`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[410px] flex flex-col items-center justify-center overflow-hidden">
        {phase === 'idle' ? (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <BookOpen className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Lexicon Swipe Deck</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                Drag cards <span className="text-violet-300 font-semibold">← SEEN</span> or{' '}
                <span className="text-amber-300 font-semibold">NEW →</span>, or flick using{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">S</kbd> /{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">N</kbd>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-7 py-3 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm shadow-lg shadow-amber-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Deal Word Deck
            </button>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-7 flex flex-col items-center">
            {/* Stacked Cards Visual */}
            <div className="relative w-full h-48 flex items-center justify-center">
              <div className="absolute w-[90%] h-40 rounded-3xl bg-white/[0.025] border border-white/[0.06] translate-y-3 scale-95" />
              <div
                onPointerDown={(e) => {
                  setDragging(true);
                  pointerStartXRef.current = e.clientX;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!dragging) return;
                  setDragX(e.clientX - pointerStartXRef.current);
                }}
                onPointerUp={() => {
                  if (!dragging) return;
                  setDragging(false);
                  if (dragX < -65) commitAnswer('seen');
                  else if (dragX > 65) commitAnswer('new');
                  else setDragX(0);
                }}
                style={{
                  transform: `translateX(${dragX}px) rotate(${dragX * 0.06}deg)`,
                  transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={`relative w-full h-44 rounded-3xl border-2 flex items-center justify-center select-none cursor-grab active:cursor-grabbing touch-none ${
                  flashResult === 'bad'
                    ? 'bg-rose-500/15 border-rose-400 animate-shake'
                    : flashResult === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-400/50'
                    : 'bg-[#161925] border-white/15 shadow-2xl'
                }`}
              >
                <span
                  style={{ opacity: seenOpacity }}
                  className="absolute top-4 left-4 px-2.5 py-1 rounded-lg border-2 border-violet-400 text-violet-300 font-display font-extrabold text-xs tracking-widest -rotate-12"
                >
                  SEEN
                </span>
                <span
                  style={{ opacity: newOpacity }}
                  className="absolute top-4 right-4 px-2.5 py-1 rounded-lg border-2 border-amber-400 text-amber-300 font-display font-extrabold text-xs tracking-widest rotate-12"
                >
                  NEW
                </span>

                <div className="text-4xl sm:text-5xl font-display font-extrabold text-white tracking-tight">
                  {currentWord}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full">
              <button
                type="button"
                onClick={() => commitAnswer('seen')}
                className="py-3.5 rounded-2xl bg-violet-500/15 border border-violet-400/40 hover:bg-violet-500/25 text-violet-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" /> SEEN <span className="text-xs opacity-60">[S]</span>
              </button>
              <button
                type="button"
                onClick={() => commitAnswer('new')}
                className="py-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25 text-amber-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                NEW <span className="text-xs opacity-60">[N]</span> <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
