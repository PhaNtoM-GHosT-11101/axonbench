import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Hash } from 'lucide-react';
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

    const totalMs = 1400 + len * 460;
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
    soundEngine.tick(720);
    await onBeginRun();
    runStartRef.current = performance.now();
    setDigitsCount(1);
    launchLevel(1);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = guessStr.trim();
    if (!clean) return;

    if (clean === targetStr) {
      soundEngine.chime(digitsCount);
      const next = digitsCount + 1;
      setDigitsCount(next);
      launchLevel(next);
    } else {
      soundEngine.error();
      setPhase('feedback');
    }
  };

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
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Length: <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{digitsCount} digits</span>
        </span>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-10 min-h-[380px] flex flex-col items-center justify-center">
        {phase === 'idle' && (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
              <Hash className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Digit Horizon</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Average human working memory holds 7 digits. Push past your limit as each round adds one more digit.
            </p>
            <button
              type="button"
              onClick={() => void startGame()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Number Memory
            </button>
          </div>
        )}

        {phase === 'show' && (
          <div className="w-full max-w-md text-center space-y-6">
            <div className="text-4xl sm:text-5xl font-mono-tabular font-extrabold tracking-widest text-white break-all">
              {targetStr}
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {phase === 'input' && (
          <form onSubmit={handleSubmit} className="w-full max-w-md text-center space-y-4">
            <div className="text-sm text-slate-400">Type the exact number you just saw:</div>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={guessStr}
              onChange={(e) => setGuessStr(e.target.value.replace(/\D/g, ''))}
              className="w-full text-center text-3xl sm:text-4xl font-mono-tabular font-bold py-3 px-4 rounded-xl bg-black/50 border border-cyan-400/40 text-white focus:outline-none focus:border-cyan-300"
            />
            <button
              type="submit"
              className="px-8 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Submit (Enter)
            </button>
          </form>
        )}

        {phase === 'feedback' && (
          <div className="text-center space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400">Expected</div>
              <div className="text-2xl font-mono-tabular font-bold text-emerald-300">{targetStr}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400">Your Answer</div>
              <div className="text-2xl font-mono-tabular font-bold text-rose-400 line-through">
                {guessStr}
              </div>
            </div>
            <button
              type="button"
              onClick={finishRun}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Save Telemetry ({Math.max(1, digitsCount - 1)} digits)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
