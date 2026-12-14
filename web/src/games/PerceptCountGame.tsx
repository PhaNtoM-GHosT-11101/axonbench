import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { PrecisionDial } from '../components/PrecisionDial';
import { soundEngine } from '../lib/audio';
import { launchConfetti, prepareCanvas } from '../lib/fx';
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

const ORB_PALETTE = ['#00E5FF', '#18FFB2', '#FF3B9A', '#FFD600', '#A855F7'];
const QUICK_PRESETS = [20, 35, 50, 65, 80];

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
  const flash_ms = diff === 'extreme' ? 520 : diff === 'hard' ? 750 : 1020;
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

  // Direct keyboard numeric typing during guess phase
  useEffect(() => {
    if (phase !== 'guess') return;
    let buffer = '';
    let clearTimer: number | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        buffer = (buffer + e.key).slice(-3);
        const num = Math.max(1, Math.min(150, Number(buffer)));
        soundEngine.dialDetent();
        setGuess(num);
        if (clearTimer) window.clearTimeout(clearTimer);
        clearTimer = window.setTimeout(() => {
          buffer = '';
        }, 900);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuess((g) => Math.max(5, g - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuess((g) => Math.min(110, g + 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        lockGuess();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  });

  // 60fps Colorful Firefly Swarm Canvas + Flash Arc Timer + Counting Reveal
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
            ? Math.min(spec.dots.length, Math.floor(t * 70) + 3)
            : spec.dots.length;

        for (let i = 0; i < revealCap; i++) {
          const d = spec.dots[i];
          const color = ORB_PALETTE[i % ORB_PALETTE.length];
          const driftX = phase === 'flash' ? Math.sin(t * 5.2 + i * 1.1) * 4 : 0;
          const driftY = phase === 'flash' ? Math.cos(t * 4.7 + i * 1.7) * 4 : 0;
          const px = d.x * w + driftX;
          const py = d.y * h + driftY;

          const grad = ctx.createRadialGradient(px, py, 1, px, py, 14);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.4, color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Countdown progress arc during flash
        if (phase === 'flash') {
          const frac = Math.max(0, 1 - (now - started) / spec.flash_ms);
          ctx.strokeStyle = '#00E5FF';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(w - 28, 28, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.stroke();
        } else if (phase === 'reveal') {
          // Running tally counter badge
          ctx.fillStyle = 'rgba(9, 8, 20, 0.88)';
          ctx.strokeStyle = '#18FFB2';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(w / 2 - 66, h - 42, 132, 30, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#18FFB2';
          ctx.font = '800 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`COUNTED: ${revealCap}`, w / 2, h - 22);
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
        ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
        ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Tap a ballpark chip, type a number, or slide the dial below', w / 2, h / 2);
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
    if (pts >= 88) launchConfetti();
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess, actual, difficulty },
        });
      }, 1750);
    }
  };

  return (
    <div className="rounded-3xl arena-stage p-5 sm:p-7 min-h-[430px] flex flex-col justify-between animate-stage-enter">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-400/15 border-2 border-emerald-400/40 flex items-center justify-center text-[#18FFB2]">
            <Sparkles className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-white">Dot Swarm</h3>
            <p className="text-xs text-zinc-300 max-w-md mx-auto mt-1.5">
              Catch a colorful swarm of drifting fireflies before the timer ring closes, then snap to your count estimate.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-4 py-1.5 rounded-xl text-xs font-extrabold uppercase border-2 cursor-pointer transition ${
                  difficulty === d
                    ? 'border-[#18FFB2] text-[#18FFB2] bg-[#18FFB2]/15'
                    : 'border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-8 py-3 btn-primary text-sm cursor-pointer"
          >
            Flash Firefly Swarm
          </button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '245px' }}
            className="rounded-2xl bg-[#070612] border border-white/10"
          />

          {phase === 'flash' && (
            <div className="pt-4 text-center text-xs uppercase tracking-[0.22em] text-[#18FFB2] font-extrabold">
              Count With Your Instinct!
            </div>
          )}

          {phase === 'guess' && (
            <div className="pt-4 space-y-3 animate-pop-in">
              {/* Quick 1-tap Cluster Presets */}
              <div className="flex items-center justify-center gap-2">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundEngine.tick(700 + preset * 4);
                      setGuess(preset);
                    }}
                    className={`px-3 py-1 rounded-xl font-mono-tabular text-xs font-bold border transition cursor-pointer ${
                      Math.abs(guess - preset) <= 3
                        ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                        : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
                    }`}
                  >
                    ~{preset}
                  </button>
                ))}
              </div>

              <PrecisionDial value={guess} min={5} max={110} unit="dots" onChange={setGuess} />

              <button
                type="button"
                onClick={lockGuess}
                className="w-full py-3 btn-hot text-sm cursor-pointer"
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
                  <span className="text-white font-extrabold text-xl">{guess}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Actual</span>
                  <span className="text-[#18FFB2] font-extrabold text-xl">{spec.dots.length}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Score</span>
                  <span className="text-[#FFD600] font-extrabold text-xl">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guess)}
                  className="px-6 py-3 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  {dailyFinalStep ? 'Finish Daily' : 'Next Round'} <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
