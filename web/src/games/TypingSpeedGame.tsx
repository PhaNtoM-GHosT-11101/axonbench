import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ghost, Keyboard, RotateCw } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { TYPING_PASSAGES } from './wordBank';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

type TypingCategory = 'science' | 'words' | 'code';

const WORD_SPRINTS = [
  'velocity focus reflex rhythm precision memory signal matrix horizon delta vector neural spark calibration pulse engine kinetic sequence recall timing',
  'prism cobalt zenith beacon momentum quantum crystal compass cascade inertia aperture mirror cipher spectrum orbital horizon vertex horizon steady flow',
];

const CODE_SNIPPETS = [
  'pub fn normalize_score(raw: f64, mean: f64) -> f64 { let z = (raw - mean).abs(); (100.0 * (-0.04 * z).exp()).clamp(0.0, 100.0) }',
  'const lerp = (a: number, b: number, t: number): number => a + (b - a) * Math.min(1, Math.max(0, t)); export async function syncRun() { return lerp(0, 100, 0.92); }',
];

function pickPassage(cat: TypingCategory): string {
  if (cat === 'words') return WORD_SPRINTS[Math.floor(Math.random() * WORD_SPRINTS.length)];
  if (cat === 'code') return CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)];
  return TYPING_PASSAGES[Math.floor(Math.random() * TYPING_PASSAGES.length)];
}

export function TypingSpeedGame({ onBeginRun, onComplete }: Props) {
  const [category, setCategory] = useState<TypingCategory>('science');
  const [ghostWpm, setGhostWpm] = useState<number>(85);
  const [passage, setPassage] = useState(() => pickPassage('science'));
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [wpmHistory, setWpmHistory] = useState<number[]>([]);
  const [focused, setFocused] = useState(true);
  const [caretPos, setCaretPos] = useState({ left: 0, top: 0 });
  const [ghostPos, setGhostPos] = useState({ left: 0, top: 0 });
  const [ghostIdx, setGhostIdx] = useState(0);

  const startMsRef = useRef<number | null>(null);
  const challengeStartedRef = useRef(false);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    hiddenInputRef.current?.focus();
  }, [passage]);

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

  useLayoutEffect(() => {
    if (ghostWpm <= 0) return;
    const idx = Math.min(ghostIdx, passage.length - 1);
    const span = charRefs.current[idx];
    if (span) {
      setGhostPos({
        left: ghostIdx >= passage.length ? span.offsetLeft + span.offsetWidth : span.offsetLeft,
        top: span.offsetTop + 3,
      });
    }
  }, [ghostIdx, ghostWpm, passage]);

  useEffect(() => {
    if (!startMsRef.current) return;
    const id = window.setInterval(() => {
      if (!startMsRef.current) return;
      const elapsedMs = performance.now() - startMsRef.current;
      const mins = Math.max(elapsedMs / 60000, 0.01);
      const wpm = Math.round(typed.length / 5 / mins);
      setLiveWpm(wpm);
      setWpmHistory((prev) => [...prev.slice(-24), wpm]);

      if (ghostWpm > 0) {
        const charsPerMs = (ghostWpm * 5) / 60000;
        setGhostIdx(Math.min(passage.length, Math.floor(elapsedMs * charsPerMs)));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [typed.length, ghostWpm, passage.length]);

  const resetWithCategory = (cat: TypingCategory) => {
    soundEngine.tick(720);
    setCategory(cat);
    setPassage(pickPassage(cat));
    setTyped('');
    setErrors(0);
    setLiveWpm(0);
    setGhostIdx(0);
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
          category,
          ghost_wpm: ghostWpm,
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
    <div className="space-y-4 animate-stage-enter">
      {/* Mode + Ghost Racer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 text-xs">
          <div className="px-3 py-1 rounded-full bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] font-extrabold">
            <span>WPM </span>
            <span className="font-mono-tabular text-sm">{liveWpm}</span>
          </div>
          <div className="px-3 py-1 rounded-full bg-[#3DFFAE] text-[#0E0D0B] border-2 border-[#0E0D0B] font-extrabold">
            <span>ACC </span>
            <span className="font-mono-tabular text-sm">{liveAcc}%</span>
          </div>
          {wpmHistory.length >= 2 && (
            <svg width="84" height="20" className="overflow-visible hidden sm:block">
              <polyline
                fill="none"
                stroke="#D9FF00"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={wpmHistory
                  .map((v, i) => {
                    const x = (i / Math.max(wpmHistory.length - 1, 1)) * 84;
                    const max = Math.max(...wpmHistory, 80);
                    const y = 18 - (v / max) * 16;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            </svg>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 bg-[#221E18] p-1 rounded-xl border-2 border-[#0E0D0B]">
            {(
              [
                ['science', 'Quotes'],
                ['words', 'Words'],
                ['code', 'Code'],
              ] as const
            ).map(([c, label]) => (
              <button
                key={c}
                type="button"
                onClick={() => resetWithCategory(c)}
                className={`px-3 py-1 rounded-lg font-display font-extrabold cursor-pointer transition ${
                  category === c
                    ? 'bg-[#D9FF00] text-[#0E0D0B]'
                    : 'text-[#FFF6E5]/65 hover:text-[#FFF6E5]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setGhostWpm((g) => (g === 0 ? 75 : g === 75 ? 105 : g === 105 ? 135 : 0))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF73E6] border-2 border-[#0E0D0B] text-[#0E0D0B] font-mono-tabular font-extrabold cursor-pointer"
          >
            <Ghost className="w-3.5 h-3.5" /> {ghostWpm > 0 ? `${ghostWpm} WPM` : 'Ghost Off'}
          </button>

          <button
            type="button"
            onClick={() => resetWithCategory(category)}
            className="inline-flex items-center gap-1 text-[#0E0D0B] bg-[#FFF6E5] hover:bg-[#D9FF00] px-3 py-1.5 rounded-xl border-2 border-[#0E0D0B] font-display font-extrabold cursor-pointer transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      <div
        onClick={() => hiddenInputRef.current?.focus()}
        className="relative rounded-3xl arena-stage p-7 sm:p-11 min-h-[430px] flex flex-col justify-center cursor-text overflow-hidden"
      >
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-[#0E0D0B]">
          <div
            className="h-full bg-[#D9FF00] transition-all duration-100"
            style={{ width: `${Math.round((typed.length / Math.max(passage.length, 1)) * 100)}%` }}
          />
        </div>
        <input
          ref={hiddenInputRef}
          type="text"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          value={typed}
          onChange={(e) => handleTyping(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Typing input"
          className="opacity-0 absolute inset-0 w-full h-full cursor-text"
        />

        <div className="relative font-mono-tabular text-base sm:text-xl md:text-2xl leading-[1.8] tracking-tight select-none max-w-3xl mx-auto">
          {/* Ghost Pacemaker Caret */}
          {ghostWpm > 0 && startMsRef.current !== null && (
            <span
              style={{
                transform: `translate3d(${ghostPos.left}px, ${ghostPos.top}px, 0)`,
                transition: 'transform 100ms linear',
              }}
              className="pointer-events-none absolute top-0 left-0 w-[3px] h-[1.45em] rounded-full bg-[#FF73E6]"
            />
          )}

          {/* Smooth Gliding Player Caret */}
          {focused && (
            <span
              style={{
                transform: `translate3d(${caretPos.left}px, ${caretPos.top}px, 0)`,
                transition: 'transform 55ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="pointer-events-none absolute top-0 left-0 w-[3px] h-[1.45em] rounded-full bg-[#D9FF00]"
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
                      ? 'text-[#FFF6E5]'
                      : 'text-[#FFF6E5] bg-[#FF4D2E] rounded-sm px-[1px]'
                    : 'text-[#FFF6E5]/35'
                }
              >
                {ch}
              </span>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-[#FFF6E5]/60 font-mono-tabular pointer-events-none">
          <Keyboard className="w-3.5 h-3.5 text-[#D9FF00]" />
          {typed.length === 0
            ? focused
              ? 'Just start typing to race the bubblegum ghost pacemaker'
              : 'Click passage to resume focus'
            : `${typed.length} / ${passage.length} chars`}
        </div>
      </div>
    </div>
  );
}
