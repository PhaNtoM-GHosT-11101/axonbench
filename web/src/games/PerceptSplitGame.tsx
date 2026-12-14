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

          // Vinyl black hardware bar with cream border
          ctx.fillStyle = '#0E0D0B';
          ctx.strokeStyle = '#FFF6E5';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(padX, barY, barW, barH, 12);
          ctx.fill();
          ctx.stroke();

          const userX = padX + (visualPctRef.current / 100) * barW;

          // Bold acid-lime left fill ribbon
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(padX, barY, barW, barH, 12);
          ctx.clip();
          ctx.fillStyle = '#D9FF00';
          ctx.fillRect(padX, barY, userX - padX, barH);

          // Reveal error band & true mint guillotine line
          if (phaseRef.current === 'reveal') {
            const trueX = padX + (specRef.current.target_pct / 100) * barW;
            ctx.fillStyle = 'rgba(61, 255, 174, 0.38)';
            ctx.fillRect(Math.min(userX, trueX), barY, Math.abs(userX - trueX), barH);
            ctx.strokeStyle = '#3DFFAE';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(trueX, barY - 8);
            ctx.lineTo(trueX, barY + barH + 8);
            ctx.stroke();
          }
          ctx.restore();

          // Coral guillotine knife blade + handle knobs
          ctx.save();
          ctx.strokeStyle = '#FF4D2E';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(userX, barY - 12);
          ctx.lineTo(userX, barY + barH + 12);
          ctx.stroke();

          ctx.fillStyle = '#FF4D2E';
          ctx.strokeStyle = '#FFF6E5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(userX, barY - 14, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(userX, barY + barH + 14, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
    fxRef.current.burst(trueX, 75, '#3DFFAE', 18, 220);
    fxRef.current.ring(trueX, 75, '#3DFFAE', 52);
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
    <div className="rounded-3xl arena-stage p-6 sm:p-10 min-h-[420px] flex flex-col justify-center animate-stage-enter">
      {phase === 'idle' ? (
        <div className="text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FF73E6] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] rotate-3 flex items-center justify-center text-[#0E0D0B]">
            <Scissors className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Line Split Caliper</h3>
            <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
              Slide the vermilion blade along the ink gauge bar to slice at the exact percentage.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-4 py-1.5 rounded-xl text-xs font-display font-extrabold uppercase border-2 cursor-pointer transition ${
                  difficulty === d
                    ? 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                    : 'bg-[#221E18] border-[#FFF6E5]/15 text-[#FFF6E5]/70 hover:text-[#FFF6E5]'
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
            Start Split
          </button>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto w-full space-y-6">
          <div className="text-center space-y-1">
            <div className="text-xs uppercase tracking-[0.22em] text-[#FFF6E5]/65 font-mono-tabular font-bold">
              Slice From Left Edge At
            </div>
            <div className="text-5xl sm:text-6xl font-display font-extrabold font-mono-tabular text-[#D9FF00]">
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
            <div className="space-y-2.5">
              <div className="text-center text-xs text-[#FFF6E5]/65">
                Drag across the gauge or nudge with ← / → arrow keys
              </div>
              <button
                type="button"
                onClick={lockSplit}
                className="w-full py-3 btn-primary text-xs cursor-pointer"
              >
                Lock Blade
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 font-mono-tabular">
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Your Slice</span>
                  <span className="text-[#FF4D2E] font-extrabold text-xl">{guessPct.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Target</span>
                  <span className="text-[#3DFFAE] font-extrabold text-xl">{spec.ratio_label}</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Precision</span>
                  <span className="text-[#D9FF00] font-extrabold text-xl">{score.toFixed(1)} pts</span>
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
