import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Keyboard, RotateCw } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { TYPING_PASSAGES } from './wordBank';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function TypingSpeedGame({ onBeginRun, onComplete }: Props) {
  const [passage, setPassage] = useState(
    () => TYPING_PASSAGES[Math.floor(Math.random() * TYPING_PASSAGES.length)]
  );
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [wpmHistory, setWpmHistory] = useState<number[]>([]);
  const [focused, setFocused] = useState(true);
  const [caretPos, setCaretPos] = useState({ left: 0, top: 0 });

  const startMsRef = useRef<number | null>(null);
  const challengeStartedRef = useRef(false);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const textBoxRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    hiddenInputRef.current?.focus();
  }, [passage]);

  // Gliding caret measurement
  useLayoutEffect(() => {
    const idx = Math.min(typed.length, passage.length - 1);
    const span = charRefs.current[idx];
    if (span) {
      setCaretPos({
        left: typed.length >= passage.length ? span.offsetLeft + span.offsetWidth : span.offsetLeft,
        top: span.offsetTop + 3,
      });
    }
  }, [typed, passage]);

  useEffect(() => {
    if (!startMsRef.current) return;
    const id = window.setInterval(() => {
      if (!startMsRef.current) return;
      const mins = Math.max((performance.now() - startMsRef.current) / 60000, 0.01);
      const wpm = Math.round(typed.length / 5 / mins);
      setLiveWpm(wpm);
      setWpmHistory((prev) => [...prev.slice(-24), wpm]);
    }, 350);
    return () => window.clearInterval(id);
  }, [typed.length]);

  const loadNewPassage = () => {
    soundEngine.tick(720);
    const next = TYPING_PASSAGES[Math.floor(Math.random() * TYPING_PASSAGES.length)];
    setPassage(next);
    setTyped('');
    setErrors(0);
    setLiveWpm(0);
    setWpmHistory([]);
    startMsRef.current = null;
    challengeStartedRef.current = false;
    hiddenInputRef.current?.focus();
  };

  const handleTyping = (val: string) => {
    if (startMsRef.current === null && val.length > 0) {
      startMsRef.current = performance.now();
      if (!challengeStartedRef.current) {
        challengeStartedRef.current = true;
        void onBeginRun();
      }
    }

    if (val.length > typed.length) {
      const idx = val.length - 1;
      if (val[idx] !== passage[idx]) {
        soundEngine.error();
        setErrors((e) => e + 1);
      } else {
        soundEngine.mechKey(idx);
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

  const liveAcc =
    typed.length === 0
      ? 100
      : Math.max(0, Math.round(((typed.length - errors) / typed.length) * 100));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-5 text-xs">
          <div>
            <span className="text-zinc-500">WPM </span>
            <span className="font-mono-tabular font-extrabold text-amber-300 text-lg">{liveWpm}</span>
          </div>
          <div>
            <span className="text-zinc-500">ACC </span>
            <span className="font-mono-tabular font-bold text-emerald-300 text-sm">{liveAcc}%</span>
          </div>
          {wpmHistory.length >= 2 && (
            <svg width="90" height="22" className="overflow-visible hidden sm:block">
              <polyline
                fill="none"
                stroke="#FFB020"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={wpmHistory
                  .map((v, i) => {
                    const x = (i / Math.max(wpmHistory.length - 1, 1)) * 90;
                    const max = Math.max(...wpmHistory, 80);
                    const y = 20 - (v / max) * 18;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            </svg>
          )}
        </div>

        <button
          type="button"
          onClick={loadNewPassage}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.07] cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" /> New Passage
        </button>
      </div>

      <div
        onClick={() => hiddenInputRef.current?.focus()}
        className="relative rounded-[4px] arena-stage p-7 sm:p-11 min-h-[380px] flex flex-col justify-center cursor-text"
      >
        <input
          ref={hiddenInputRef}
          type="text"
          value={typed}
          onChange={(e) => handleTyping(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Typing input"
          className="opacity-0 absolute inset-0 w-full h-full cursor-text"
        />

        <div
          ref={textBoxRef}
          className="relative font-mono-tabular text-xl sm:text-2xl leading-[1.85] tracking-tight select-none max-w-3xl mx-auto"
        >
          {/* Smooth gliding caret */}
          {focused && (
            <span
              style={{
                transform: `translate3d(${caretPos.left}px, ${caretPos.top}px, 0)`,
                transition: 'transform 55ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="pointer-events-none absolute top-0 left-0 w-[2.5px] h-[1.45em] rounded-full bg-amber-300 shadow-[0_0_12px_#FFB020]"
            />
          )}

          {passage.split('').map((ch, idx) => {
            const isTyped = idx < typed.length;
            const ok = isTyped && typed[idx] === ch;
            return (
              <span
                key={idx}
                ref={(el) => {
                  charRefs.current[idx] = el;
                }}
                className={
                  isTyped
                    ? ok
                      ? 'text-zinc-100'
                      : 'text-rose-400 bg-rose-500/20 rounded-xs'
                    : 'text-zinc-600'
                }
              >
                {ch}
              </span>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-zinc-500 pointer-events-none">
          <Keyboard className="w-3.5 h-3.5 text-amber-400/70" />
          {typed.length === 0
            ? focused
              ? 'Just start typing — timer triggers on your first keystroke'
              : 'Click text area to focus keyboard'
            : `${typed.length} / ${passage.length} characters`}
        </div>
      </div>
    </div>
  );
}
