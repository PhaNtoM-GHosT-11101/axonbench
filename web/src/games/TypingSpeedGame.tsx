import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { TYPING_PASSAGES } from './wordBank';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function TypingSpeedGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'ready' | 'typing'>('idle');
  const [passage, setPassage] = useState('');
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);

  const startMsRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const initPassage = async () => {
    soundEngine.tick(720);
    await onBeginRun();
    const p = TYPING_PASSAGES[Math.floor(Math.random() * TYPING_PASSAGES.length)];
    setPassage(p);
    setTyped('');
    setErrors(0);
    setLiveWpm(0);
    startMsRef.current = null;
    setPhase('ready');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (phase !== 'typing' || !startMsRef.current) return;
    const id = window.setInterval(() => {
      if (!startMsRef.current) return;
      const mins = Math.max((performance.now() - startMsRef.current) / 60000, 0.01);
      setLiveWpm(Math.round(typed.length / 5 / mins));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, typed.length]);

  const handleChange = (val: string) => {
    if (phase === 'idle') return;
    if (startMsRef.current === null && val.length > 0) {
      startMsRef.current = performance.now();
      setPhase('typing');
    }

    if (val.length > typed.length) {
      const idx = val.length - 1;
      if (val[idx] !== passage[idx]) {
        soundEngine.error();
        setErrors((e) => e + 1);
      } else {
        soundEngine.tick(620 + (idx % 6) * 20, 0.035, 0.025);
      }
    }

    const capped = val.slice(0, passage.length);
    setTyped(capped);

    if (capped.length === passage.length && startMsRef.current !== null) {
      const elapsedMs = Math.max(4100, performance.now() - startMsRef.current);
      const mins = elapsedMs / 60000;
      let correctChars = 0;
      for (let i = 0; i < passage.length; i++) {
        if (capped[i] === passage[i]) correctChars++;
      }
      const accuracy = (correctChars / passage.length) * 100;
      const netWpm = Math.max(5, Math.round((correctChars / 5 / mins) * 10) / 10);
      soundEngine.fanfare(netWpm >= 85);
      onComplete({
        rawValue: netWpm,
        durationMs: Math.round(elapsedMs),
        metadata: {
          raw_wpm: Math.round(passage.length / 5 / mins),
          accuracy_pct: Math.round(accuracy * 10) / 10,
          errors,
        },
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Live Velocity: <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{liveWpm} WPM</span>
        </span>
        <span>
          Progress:{' '}
          <span className="font-mono-tabular text-slate-200">
            {typed.length}/{passage.length || 0}
          </span>
        </span>
      </div>

      <div
        onClick={() => inputRef.current?.focus()}
        className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-8 min-h-[380px] flex flex-col justify-center cursor-text"
      >
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Keyboard className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Velocity Keys</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Type the passage below as fast and cleanly as possible. Timer starts on your very first keystroke.
            </p>
            <button
              type="button"
              onClick={() => void initPassage()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Load Typing Passage
            </button>
          </div>
        ) : (
          <div className="space-y-5 max-w-3xl mx-auto w-full">
            <div className="text-lg sm:text-xl leading-relaxed font-mono-tabular select-none p-5 rounded-xl bg-black/40 border border-white/[0.06]">
              {passage.split('').map((ch, idx) => {
                const isTyped = idx < typed.length;
                const isCurrent = idx === typed.length;
                const isOk = isTyped && typed[idx] === ch;
                return (
                  <span
                    key={idx}
                    className={
                      isCurrent
                        ? 'bg-cyan-400/30 text-white border-b-2 border-cyan-300'
                        : isTyped
                        ? isOk
                          ? 'text-emerald-300'
                          : 'text-rose-400 bg-rose-500/20 underline'
                        : 'text-slate-500'
                    }
                  >
                    {ch}
                  </span>
                );
              })}
            </div>

            <input
              ref={inputRef}
              type="text"
              value={typed}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Start typing here..."
              className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-cyan-400/30 text-sm font-mono-tabular text-white focus:outline-none focus:border-cyan-300"
            />
          </div>
        )}
      </div>
    </div>
  );
}
