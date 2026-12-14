import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Heart } from 'lucide-react';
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

  const runStartRef = useRef<number>(0);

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
    soundEngine.tick(720);
    await onBeginRun();
    runStartRef.current = performance.now();
    const fresh = new Set<string>();
    const first = pickNextWord(fresh, '');
    setSeenSet(fresh);
    setCurrentWord(first);
    setScore(0);
    setLives(3);
    setPhase('playing');
  };

  const answer = useCallback(
    (choice: 'seen' | 'new') => {
      if (phase !== 'playing') return;
      const alreadySeen = seenSet.has(currentWord);
      const correct = (choice === 'seen' && alreadySeen) || (choice === 'new' && !alreadySeen);

      const nextSeen = new Set(seenSet);
      nextSeen.add(currentWord);
      setSeenSet(nextSeen);

      if (correct) {
        const nextScore = score + 1;
        soundEngine.hit(nextScore);
        setScore(nextScore);
        setCurrentWord(pickNextWord(nextSeen, currentWord));
      } else {
        soundEngine.error();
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
        answer('seen');
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
        e.preventDefault();
        answer('new');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, answer]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Score: <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{score}</span>
          <span className="ml-2 text-slate-500">({seenSet.size} words tracked)</span>
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${i < lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-10 min-h-[380px] flex flex-col items-center justify-center">
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Lexicon Pulse</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Decide rapidly whether each word has appeared before in this session. Keys:{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">S</kbd> Seen /{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">N</kbd> New.
            </p>
            <button
              type="button"
              onClick={() => void startGame()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Verbal Test
            </button>
          </div>
        ) : (
          <div className="text-center space-y-8 w-full max-w-md">
            <div className="py-6 px-4 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
              <div className="text-4xl sm:text-5xl font-display font-bold text-white tracking-tight">
                {currentWord}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => answer('seen')}
                className="py-3.5 rounded-xl bg-violet-500/20 border border-violet-400/40 hover:bg-violet-500/30 text-violet-200 font-bold text-base cursor-pointer transition"
              >
                SEEN <span className="text-xs opacity-60 ml-1">[S]</span>
              </button>
              <button
                type="button"
                onClick={() => answer('new')}
                className="py-3.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 hover:bg-cyan-500/30 text-cyan-200 font-bold text-base cursor-pointer transition"
              >
                NEW <span className="text-xs opacity-60 ml-1">[N]</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
