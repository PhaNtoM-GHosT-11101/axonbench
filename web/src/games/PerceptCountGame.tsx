import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { PrecisionDial } from '../components/PrecisionDial';
import { soundEngine } from '../lib/audio';
import { prepareCanvas } from '../lib/fx';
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
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateRandomDots(diff: Difficulty): DailyCountSpec {
  const n = Math.floor(18 + Math.random() * (diff === 'extreme' ? 74 : diff === 'hard' ? 66 : 58));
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
  const flash_ms = diff === 'extreme' ? 450 : diff === 'hard' ? 680 : 920;
  return { flash_ms, dots };
}

export function PerceptCountGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'flash' | 'guess' | 'reveal'>(isDaily ? 'flash' : 'idle');
  const [spec, setSpec] = useState<DailyCountSpec>(() => dailySpec ?? { flash_ms: 900, dots: [] });
  const [guess, setGuess] = useState<number>(40);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuess(40);
      setScore(null);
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

  // Smooth animated particle shimmer during flash and sequential illumination on reveal
  useEffect(() => {
    if (phase === 'idle') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const started = performance.now();

    const draw = (now: number) => {
      const t = (now - started) / 1000;
      const w = 660;
      const h = 250;
      const ctx = prepareCanvas(canvas, w, h);
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);

      if (phase === 'flash' || phase === 'reveal') {
        const revealCap =
          phase === 'reveal'
            ? Math.min(spec.dots.length, Math.floor(t * 95) + 4)
            : spec.dots.length;

        for (let i = 0; i < revealCap; i++) {
          const d = spec.dots[i];
          const jitterX = phase === 'flash' ? Math.sin(t * 6 + i) * 1.6 : 0;
          const jitterY = phase === 'flash' ? Math.cos(t * 5 + i * 1.3) * 1.6 : 0;
          const px = d.x * w + jitterX;
          const py = d.y * h + jitterY;
          const grad = ctx.createRadialGradient(px, py, 1, px, py, 12);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.45, phase === 'reveal' ? '#34F5C5' : '#28DCFF');
          grad.addColorStop(1, 'rgba(40, 220, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        if (phase === 'flash' || revealCap < spec.dots.length) {
          raf = requestAnimationFrame(draw);
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        for (let gx = 28; gx < w; gx += 36) {
          for (let gy = 24; gy < h; gy += 36) {
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
        }
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.font = '500 13px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Drag the micrometer ruler below to dial your estimate', w / 2, h / 2);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [phase, spec]);

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const generated = generateRandomDots(difficulty);
    setSpec(generated);
    setGuess(38);
    setScore(null);
    setPhase('flash');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPhase('guess'), generated.flash_ms);
  };

  const lockGuess = () => {
    const actual = spec.dots.length;
    const pts = scorePerceptCount(guess, actual);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess, actual, difficulty },
        });
      }, 1550);
    }
  };

  return (
    <div className="rounded-2xl arena-stage p-5 sm:p-7 min-h-[420px] flex flex-col justify-between animate-stage-enter">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#28DCFF]/10 border border-[#28DCFF]/30 flex items-center justify-center text-[#28DCFF]">
            <Sparkles className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-display font-bold text-2xl text-white">Dot Count</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
              Estimate the flashed dot swarm with Weber&apos;s Law precision on the scrolling micrometer dial.
            </p>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold uppercase border cursor-pointer transition ${
                  difficulty === d
                    ? 'border-[#28DCFF] text-[#28DCFF] bg-[#28DCFF]/10'
                    : 'border-white/[0.1] text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-7 py-3 btn-primary text-xs cursor-pointer"
          >
            Flash Swarm
          </button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '250px' }}
            className="rounded-xl bg-black/45 border border-white/[0.06]"
          />

          {phase === 'flash' && (
            <div className="pt-4 text-center text-xs uppercase tracking-[0.22em] text-[#28DCFF] font-semibold">
              Scanning Swarm...
            </div>
          )}

          {phase === 'guess' && (
            <div className="pt-4 space-y-4 animate-pop-in">
              <PrecisionDial value={guess} min={5} max={110} unit="dots" onChange={setGuess} />
              <button
                type="button"
                onClick={lockGuess}
                className="w-full py-3 btn-primary text-xs cursor-pointer"
              >
                Lock Estimate ({guess} dots)
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-4 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 text-sm font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Your Guess</span>
                  <span className="text-white font-bold text-lg">{guess}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Actual</span>
                  <span className="text-emerald-300 font-bold text-lg">{spec.dots.length}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Score</span>
                  <span className="text-[#28DCFF] font-extrabold text-lg">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guess)}
                  className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  {dailyFinalStep ? 'Finish Daily' : 'Next Round'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
