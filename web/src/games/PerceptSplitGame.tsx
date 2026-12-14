import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Scissors } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { FxLayer, prepareCanvas } from '../lib/fx';
import { scorePerceptSplit } from '../lib/scoring';
import type { GameCompletion } from './ReactionTimeGame';

interface SplitSpec {
  target_pct: number;
  ratio_label: string;
  inverted_orientation: boolean;
}

interface Props {
  dailySpec?: SplitSpec;
  onDailyAnswer?: (guessPct: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateSplitSpec(diff: Difficulty = 'normal'): SplitSpec {
  if (diff === 'extreme' || diff === 'hard') {
    const raw = Math.round((12 + Math.random() * 76) * 10) / 10;
    return {
      target_pct: raw,
      ratio_label: `${raw.toFixed(1)}%`,
      inverted_orientation: Math.random() > 0.5,
    };
  }
  const pcts = [17, 23, 28, 34, 38, 42, 62, 67, 73, 79, 84];
  const target = pcts[Math.floor(Math.random() * pcts.length)];
  return {
    target_pct: target,
    ratio_label: `${target}%`,
    inverted_orientation: Math.random() > 0.5,
  };
}

export function PerceptSplitGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'active' | 'reveal'>(isDaily ? 'active' : 'idle');
  const [spec, setSpec] = useState<SplitSpec>(() => dailySpec ?? generateSplitSpec());
  const [guessPct, setGuessPct] = useState<number>(50);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef(new FxLayer());
  const targetPctRef = useRef<number>(50);
  const visualPctRef = useRef<number>(50);
  const phaseRef = useRef(phase);
  const specRef = useRef(spec);
  const draggingRef = useRef(false);
  const runStartRef = useRef<number>(performance.now());
  const lastSoundPctRef = useRef<number>(50);

  targetPctRef.current = guessPct;
  phaseRef.current = phase;
  specRef.current = spec;

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuessPct(50);
      visualPctRef.current = 50;
      setScore(null);
      setPhase('active');
      runStartRef.current = performance.now();
    }
  }, [dailySpec]);

  useEffect(() => {
    if (phase !== 'active') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessPct((p) => Math.max(2, Math.round((p - 0.5) * 10) / 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessPct((p) => Math.min(98, Math.round((p + 0.5) * 10) / 10));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // 120fps Spring-Interpolated Laser Caliper Canvas
  useEffect(() => {
    if (phase === 'idle') return;
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const canvas = canvasRef.current;
      if (canvas) {
        const w = 640;
        const h = 150;
        const ctx = prepareCanvas(canvas, w, h);
        if (ctx) {
          ctx.clearRect(0, 0, w, h);

          // Spring smoothing on visual caliper position
          visualPctRef.current += (targetPctRef.current - visualPctRef.current) * 0.3;

          const padX = 28;
          const barW = w - padX * 2;
          const barY = 48;
          const barH = 54;

          // Sleek machined titanium bar
          ctx.fillStyle = '#121826';
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(padX, barY, barW, barH, 10);
          ctx.fill();
          ctx.stroke();

          const userX = padX + (visualPctRef.current / 100) * barW;

          // Illuminated left fill gradient
          const fillGrad = ctx.createLinearGradient(padX, 0, userX, 0);
          fillGrad.addColorStop(0, 'rgba(40, 220, 255, 0.08)');
          fillGrad.addColorStop(1, 'rgba(40, 220, 255, 0.34)');
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(padX, barY, barW, barH, 10);
          ctx.clip();
          ctx.fillStyle = fillGrad;
          ctx.fillRect(padX, barY, userX - padX, barH);

          // Reveal error band & true emerald laser line
          if (phaseRef.current === 'reveal') {
            const trueX = padX + (specRef.current.target_pct / 100) * barW;
            ctx.fillStyle = 'rgba(52, 245, 197, 0.22)';
            ctx.fillRect(Math.min(userX, trueX), barY, Math.abs(userX - trueX), barH);
            ctx.strokeStyle = '#34F5C5';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(trueX, barY - 6);
            ctx.lineTo(trueX, barY + barH + 6);
            ctx.stroke();
          }
          ctx.restore();

          // Glowing laser blade + diamond handle
          ctx.save();
          ctx.strokeStyle = '#FFB020';
          ctx.shadowColor = '#FFB020';
          ctx.shadowBlur = 14;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(userX, barY - 12);
          ctx.lineTo(userX, barY + barH + 12);
          ctx.stroke();

          ctx.fillStyle = '#FFB020';
          ctx.beginPath();
          ctx.arc(userX, barY - 14, 6, 0, Math.PI * 2);
          ctx.arc(userX, barY + barH + 14, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          fxRef.current.stepAndDraw(ctx, dt);
        }
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    fxRef.current = new FxLayer();
    setSpec(generateSplitSpec(difficulty));
    setGuessPct(50);
    visualPctRef.current = 50;
    setScore(null);
    setPhase('active');
  };

  const updateFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'active' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const padFrac = 28 / 640;
    const rel = ((e.clientX - rect.left) / rect.width - padFrac) / (1 - padFrac * 2);
    const clamped = Math.round(Math.max(2, Math.min(98, rel * 100)) * 10) / 10;
    if (Math.abs(clamped - lastSoundPctRef.current) >= 2) {
      soundEngine.dialDetent();
      lastSoundPctRef.current = clamped;
    }
    setGuessPct(clamped);
  };

  const lockSplit = () => {
    if (phase !== 'active') return;
    const pts = scorePerceptSplit(guessPct, spec.target_pct);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    const trueX = 28 + (spec.target_pct / 100) * (640 - 56);
    fxRef.current.burst(trueX, 75, '#34F5C5', 18, 220);
    fxRef.current.ring(trueX, 75, '#34F5C5', 52);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1150, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess_pct: guessPct, target_pct: spec.target_pct, difficulty },
        });
      }, 1550);
    }
  };

  return (
    <div className="rounded-2xl arena-stage p-6 sm:p-10 min-h-[420px] flex flex-col justify-center animate-stage-enter">
      {phase === 'idle' ? (
        <div className="text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#28DCFF]/10 border border-[#28DCFF]/30 flex items-center justify-center text-[#28DCFF]">
            <Scissors className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-display font-bold text-2xl text-white">Line Split Caliper</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
              Glide the spring-damped laser blade along the titanium span to match the target proportion.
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
            Start Split
          </button>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto w-full space-y-6">
          <div className="text-center space-y-1">
            <div className="text-xs uppercase tracking-[0.22em] text-zinc-400 font-semibold">
              Slice From Left Edge At
            </div>
            <div className="text-5xl sm:text-6xl font-display font-extrabold font-mono-tabular text-[#28DCFF]">
              {spec.ratio_label}
            </div>
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromPointer(e);
            }}
            onPointerMove={(e) => draggingRef.current && updateFromPointer(e)}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            style={{ width: '100%', height: '150px' }}
            className="cursor-ew-resize touch-none select-none block"
          />

          {phase === 'active' && (
            <div className="space-y-2">
              <div className="text-center text-[11px] text-zinc-500">
                Drag across the bar or nudge with ← / → arrow keys
              </div>
              <button
                type="button"
                onClick={lockSplit}
                className="w-full py-3 btn-primary text-xs cursor-pointer"
              >
                Lock Laser Blade
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Your Slice</span>
                  <span className="text-amber-300 font-bold text-lg">{guessPct.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Target</span>
                  <span className="text-emerald-300 font-bold text-lg">{spec.ratio_label}</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Precision</span>
                  <span className="text-[#28DCFF] font-extrabold text-lg">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guessPct)}
                  className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  {dailyFinalStep ? 'Finish Daily' : 'Next Round'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
