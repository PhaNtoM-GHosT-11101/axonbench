import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Hash } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function NumberMemoryGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'show' | 'input' | 'feedback'>('idle');
  const [digitsCount, setDigitsCount] = useState(1);
  const [targetStr, setTargetStr] = useState('');
  const [guessStr, setGuessStr] = useState('');
  const [progress, setProgress] = useState(100);

  const runStartRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  const launchLevel = (len: number) => {
    let str = String(Math.floor(1 + Math.random() * 9));
    for (let i = 1; i < len; i++) {
      str += String(Math.floor(Math.random() * 10));
    }
    setTargetStr(str);
    setGuessStr('');
    setPhase('show');

    const totalMs = 1350 + len * 440;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.max(0, 100 - (elapsed / totalMs) * 100);
      setProgress(pct);
      if (elapsed < totalMs) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPhase('input');
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startGame = async () => {
    soundEngine.tick(760);
    await onBeginRun();
    runStartRef.current = performance.now();
    setDigitsCount(1);
    launchLevel(1);
  };

  const submitCode = useCallback(() => {
    if (phase !== 'input' || guessStr.length === 0) return;
    if (guessStr === targetStr) {
      soundEngine.chime(digitsCount);
      const next = digitsCount + 1;
      setDigitsCount(next);
      launchLevel(next);
    } else {
      soundEngine.error();
      setPhase('feedback');
    }
  }, [phase, guessStr, targetStr, digitsCount]);

  useEffect(() => {
    if (phase !== 'input') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        soundEngine.mechKey(Number(e.key));
        setGuessStr((s) => (s.length < 32 ? s + e.key : s));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        soundEngine.tick(420, 0.04, 0.025);
        setGuessStr((s) => s.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitCode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, submitCode]);

  const finishRun = () => {
    const scoreDigits = Math.max(1, digitsCount - 1);
    const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
    onComplete({
      rawValue: scoreDigits,
      durationMs,
      metadata: { max_digits_recalled: scoreDigits, missed_at: digitsCount },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-zinc-400">
          Vault Depth:{' '}
          <span className="font-mono-tabular text-violet-300 font-bold text-sm">
            {digitsCount} digits
          </span>
        </span>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[410px] flex flex-col items-center justify-center">
        {phase === 'idle' && (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
              <Hash className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Optical Vault Decoder</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                Memorize the sequence before the laser gauge burns out, then key it straight in.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-7 py-3 rounded-xl bg-violet-400 text-zinc-950 font-bold text-sm shadow-lg shadow-violet-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Start Vault Sequence
            </button>
          </div>
        )}

        {phase === 'show' && (
          <div className="w-full max-w-lg text-center space-y-7 animate-pop-in">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {targetStr.split('').map((d, i) => (
                <span
                  key={i}
                  className="w-11 h-14 sm:w-12 sm:h-16 rounded-xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-3xl font-mono-tabular font-extrabold text-white shadow-[0_0_20px_rgba(157,107,255,0.2)]"
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-400 to-cyan-300 transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {phase === 'input' && (
          <div className="w-full max-w-md text-center space-y-6 animate-pop-in">
            <div className="text-xs uppercase tracking-[0.2em] text-zinc-400 font-semibold">
              Enter {digitsCount}-Digit Code (Keyboard or Pad)
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 min-h-[56px]">
              {Array.from({ length: Math.max(digitsCount, guessStr.length) }).map((_, i) => {
                const ch = guessStr[i];
                const isNext = i === guessStr.length;
                return (
                  <span
                    key={i}
                    className={`w-10 h-13 rounded-xl border flex items-center justify-center text-2xl font-mono-tabular font-bold transition ${
                      ch
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                        : isNext
                        ? 'bg-white/[0.06] border-cyan-400/70 animate-pulse'
                        : 'bg-white/[0.02] border-white/10 text-zinc-600'
                    }`}
                  >
                    {ch ?? ''}
                  </span>
                );
              })}
            </div>

            {/* Tactile Quick Keypad */}
            <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    soundEngine.mechKey(n);
                    setGuessStr((s) => (s.length < 32 ? s + String(n) : s));
                  }}
                  className="py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] font-mono-tabular font-bold text-white cursor-pointer"
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGuessStr((s) => s.slice(0, -1))}
                className="py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.mechKey(0);
                  setGuessStr((s) => (s.length < 32 ? s + '0' : s));
                }}
                className="py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] font-mono-tabular font-bold text-white cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={submitCode}
                className="py-2.5 rounded-xl bg-cyan-400 text-zinc-950 font-bold text-xs uppercase tracking-wider cursor-pointer hover:brightness-105"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {phase === 'feedback' && (
          <div className="text-center space-y-5 animate-pop-in">
            <div>
              <div className="text-xs uppercase tracking-widest text-zinc-400 mb-2">Digit-by-Digit Comparison</div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {targetStr.split('').map((expectedChar, idx) => {
                  const gotChar = guessStr[idx];
                  const match = gotChar === expectedChar;
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1">
                      <span
                        className={`w-9 h-11 rounded-lg border flex items-center justify-center font-mono-tabular font-bold text-lg ${
                          match
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                        }`}
                      >
                        {gotChar ?? '·'}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-zinc-400">{expectedChar}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={finishRun}
              className="px-7 py-3 rounded-xl bg-gradient-to-r from-violet-400 to-cyan-400 text-zinc-950 font-bold text-sm cursor-pointer"
            >
              Lock Score ({Math.max(1, digitsCount - 1)} Digits)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
