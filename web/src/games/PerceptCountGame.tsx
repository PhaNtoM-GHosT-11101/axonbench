import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { scorePerceptCount } from '../lib/scoring';
import type { Point2D } from '../types/api';
import type { GameCompletion } from './ReactionTimeGame';

interface DailyCountSpec {
  flash_ms: number;
  dots: Point2D[];
}

interface Props {
  dailySpec?: DailyCountSpec;
  onDailyAnswer?: (guessCount: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
}

function generateRandomDots(): { flash_ms: number; dots: Point2D[] } {
  const n = Math.floor(18 + Math.random() * 58);
  const dots: Point2D[] = [];
  let attempts = 0;
  while (dots.length < n && attempts < 2000) {
    attempts++;
    const x = 0.1 + Math.random() * 0.8;
    const y = 0.12 + Math.random() * 0.76;
    if (!dots.some((d) => Math.hypot(d.x - x, d.y - y) < 0.055)) {
      dots.push({ x, y });
    }
  }
  return { flash_ms: 920, dots };
}

export function PerceptCountGame({ dailySpec, onDailyAnswer, onBeginRun, onComplete }: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'flash' | 'guess' | 'reveal'>(isDaily ? 'flash' : 'idle');
  const [spec, setSpec] = useState<DailyCountSpec>(() => dailySpec ?? { flash_ms: 900, dots: [] });
  const [guess, setGuess] = useState<number>(40);
  const [score, setScore] = useState<number | null>(null);

  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setPhase('flash');
      runStartRef.current = performance.now();
      timerRef.current = window.setTimeout(() => setPhase('guess'), dailySpec.flash_ms);
      return () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
      };
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [dailySpec]);

  const startStandalone = async () => {
    soundEngine.tick(720);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const generated = generateRandomDots();
    setSpec(generated);
    setGuess(38);
    setScore(null);
    setPhase('flash');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPhase('guess'), generated.flash_ms);
  };

  const lockGuess = () => {
    const clean = Math.max(1, Math.min(150, Math.round(guess)));
    const actual = spec.dots.length;
    const pts = scorePerceptCount(clean, actual);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);

    if (isDaily && onDailyAnswer) {
      onDailyAnswer(clean);
      return;
    }

    setPhase('reveal');
    const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
    window.setTimeout(() => {
      onComplete?.({
        rawValue: pts,
        durationMs,
        metadata: { guess: clean, actual },
      });
    }, 1450);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-5 sm:p-7 min-h-[380px] flex flex-col justify-between">
        {phase === 'idle' ? (
          <div className="my-auto text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Swarm Count (Numerosity)</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              A swarm of nodes will flash for under a second. Trust your visual intuition and estimate the total count.
            </p>
            <button
              type="button"
              onClick={() => void startStandalone()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Flash Swarm
            </button>
          </div>
        ) : (
          <>
            <div className="relative w-full h-[265px] rounded-xl bg-black/50 border border-white/[0.06] overflow-hidden">
              {(phase === 'flash' || phase === 'reveal') &&
                spec.dots.map((d, i) => (
                  <span
                    key={i}
                    style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(0,240,255,0.75)]"
                  />
                ))}

              {phase === 'guess' && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm">
                  Swarm concealed — estimate how many dots flashed
                </div>
              )}

              {phase === 'reveal' && score !== null && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/90 border border-cyan-400/40 text-xs font-mono-tabular text-white whitespace-nowrap">
                  Your Guess: <span className="text-cyan-300 font-bold">{guess}</span> • Actual:{' '}
                  <span className="text-emerald-300 font-bold">{spec.dots.length}</span> •{' '}
                  <span className="text-amber-300 font-bold">{score.toFixed(1)} pts</span>
                </div>
              )}
            </div>

            {phase === 'guess' && (
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <input
                    type="range"
                    min={5}
                    max={110}
                    value={guess}
                    onChange={(e) => setGuess(Number(e.target.value))}
                    className="flex-1 accent-cyan-400 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={1}
                    max={150}
                    value={guess}
                    onChange={(e) => setGuess(Number(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && lockGuess()}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-center font-mono-tabular font-bold text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={lockGuess}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Lock Count Estimate ({guess} dots)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
