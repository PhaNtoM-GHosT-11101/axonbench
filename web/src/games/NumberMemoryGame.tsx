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
        <span className="px-3 py-1 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15 text-[#FFF6E5] font-bold">
          Vault Depth:{' '}
          <span className="font-mono-tabular text-[#00D4FF] font-extrabold text-sm">
            {digitsCount} digits
          </span>
        </span>
      </div>

      <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[410px] flex flex-col items-center justify-center animate-stage-enter">
        {phase === 'idle' && (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00D4FF] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] rotate-3 flex items-center justify-center text-[#0E0D0B]">
              <Hash className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Number Memory</h3>
              <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
                Memorize increasingly long digit strings before the timer bar drains out.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Start Number Memory
            </button>
          </div>
        )}

        {phase === 'show' && (
          <div className="w-full max-w-lg text-center space-y-7 animate-pop-in">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {targetStr.split('').map((d, i) => (
                <span
                  key={i}
                  className="w-12 h-15 sm:w-14 sm:h-18 rounded-2xl bg-[#FFF6E5] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] flex items-center justify-center text-3xl font-mono-tabular font-extrabold text-[#0E0D0B]"
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="w-full h-3 rounded-full bg-[#0E0D0B] border-2 border-[#FFF6E5]/20 overflow-hidden">
              <div
                className="h-full bg-[#D9FF00] transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {phase === 'input' && (
          <div className="w-full max-w-md text-center space-y-6 animate-pop-in">
            <div className="text-xs uppercase tracking-[0.2em] text-[#FFF6E5]/70 font-mono-tabular font-bold">
              Enter {digitsCount}-Digit Code (Keyboard or Pad)
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 min-h-[56px]">
              {Array.from({ length: Math.max(digitsCount, guessStr.length) }).map((_, i) => {
                const ch = guessStr[i];
                const isNext = i === guessStr.length;
                return (
                  <span
                    key={i}
                    className={`w-10 h-13 rounded-xl border-2 flex items-center justify-center text-2xl font-mono-tabular font-extrabold transition ${
                      ch
                        ? 'bg-[#D9FF00] border-[#0E0D0B] text-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                        : isNext
                        ? 'bg-[#26221C] border-[#D9FF00] animate-pulse'
                        : 'bg-[#1A1713] border-[#FFF6E5]/15 text-[#FFF6E5]/30'
                    }`}
                  >
                    {ch ?? ''}
                  </span>
                );
              })}
            </div>

            {/* Tactile Hardware Keypad */}
            <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    soundEngine.mechKey(n);
                    setGuessStr((s) => (s.length < 32 ? s + String(n) : s));
                  }}
                  className="py-2.5 rounded-xl bg-[#26221C] hover:bg-[#332E26] border-2 border-[#0E0D0B] shadow-[inset_0_-3px_0_rgba(0,0,0,0.5)] font-mono-tabular font-extrabold text-[#FFF6E5] cursor-pointer active:translate-y-0.5"
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGuessStr((s) => s.slice(0, -1))}
                className="py-2.5 rounded-xl bg-[#1A1713] hover:bg-[#FF4D2E] hover:text-[#FFF6E5] border-2 border-[#0E0D0B] text-[#FFF6E5]/70 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Delete className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.mechKey(0);
                  setGuessStr((s) => (s.length < 32 ? s + '0' : s));
                }}
                className="py-2.5 rounded-xl bg-[#26221C] hover:bg-[#332E26] border-2 border-[#0E0D0B] shadow-[inset_0_-3px_0_rgba(0,0,0,0.5)] font-mono-tabular font-extrabold text-[#FFF6E5] cursor-pointer active:translate-y-0.5"
              >
                0
              </button>
              <button
                type="button"
                onClick={submitCode}
                className="py-2.5 rounded-xl bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer hover:bg-[#3DFFAE]"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {phase === 'feedback' && (
          <div className="text-center space-y-5 animate-pop-in">
            <div>
              <div className="text-xs uppercase tracking-widest text-[#FFF6E5]/65 font-mono-tabular font-bold mb-2">Digit-by-Digit Comparison</div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {targetStr.split('').map((expectedChar, idx) => {
                  const gotChar = guessStr[idx];
                  const match = gotChar === expectedChar;
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1">
                      <span
                        className={`w-9 h-11 rounded-xl border-2 border-[#0E0D0B] flex items-center justify-center font-mono-tabular font-extrabold text-lg ${
                          match
                            ? 'bg-[#3DFFAE] text-[#0E0D0B]'
                            : 'bg-[#FF4D2E] text-[#FFF6E5]'
                        }`}
                      >
                        {gotChar ?? '·'}
                      </span>
                      <span className="text-[11px] font-mono-tabular font-bold text-[#FFF6E5]/70">{expectedChar}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={finishRun}
              className="px-7 py-3 btn-primary text-sm cursor-pointer"
            >
              Lock Score ({Math.max(1, digitsCount - 1)} Digits)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
