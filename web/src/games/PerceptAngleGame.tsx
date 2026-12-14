import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { prepareCanvas } from '../lib/fx';
import { scorePerceptAngle } from '../lib/scoring';
import type { GameCompletion } from './ReactionTimeGame';

interface AngleSpec {
  reference_deg: number;
  decoy_deg_a: number;
  decoy_deg_b: number;
  flash_ms: number;
}

interface Props {
  dailySpec?: AngleSpec;
  onDailyAnswer?: (guessDeg: number) => void;
  onBeginRun?: () => Promise<void>;
  onComplete?: (res: GameCompletion) => void;
  dailyFinalStep?: boolean;
}

type Difficulty = 'normal' | 'hard' | 'extreme';

function generateAngleSpec(diff: Difficulty = 'normal'): AngleSpec {
  const ref = Math.round((10 + Math.random() * 340) * 10) / 10;
  return {
    reference_deg: ref,
    decoy_deg_a: (ref + 22 + Math.random() * 30) % 360,
    decoy_deg_b: (ref - 22 - Math.random() * 30 + 360) % 360,
    flash_ms: diff === 'extreme' ? 620 : diff === 'hard' ? 980 : 1450,
  };
}

export function PerceptAngleGame({
  dailySpec,
  onDailyAnswer,
  onBeginRun,
  onComplete,
  dailyFinalStep,
}: Props) {
  const isDaily = Boolean(dailySpec);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [phase, setPhase] = useState<'idle' | 'study' | 'adjust' | 'reveal'>(
    isDaily ? 'study' : 'idle'
  );
  const [spec, setSpec] = useState<AngleSpec>(() => dailySpec ?? generateAngleSpec());
  const [guessDeg, setGuessDeg] = useState<number>(90);
  const [score, setScore] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetDegRef = useRef<number>(90);
  const visualDegRef = useRef<number>(90);
  const phaseRef = useRef(phase);
  const specRef = useRef(spec);
  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);
  const lastDetentDegRef = useRef<number>(90);

  targetDegRef.current = guessDeg;
  phaseRef.current = phase;
  specRef.current = spec;

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      const initDeg = Math.round(Math.random() * 359);
      setGuessDeg(initDeg);
      visualDegRef.current = initDeg;
      setScore(null);
      setPhase('study');
      runStartRef.current = performance.now();
      timerRef.current = window.setTimeout(() => setPhase('adjust'), dailySpec.flash_ms);
      return () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
      };
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [dailySpec]);

  useEffect(() => {
    if (phase !== 'adjust') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessDeg((d) => (((d - 0.5) % 360) + 360) % 360);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        soundEngine.dialDetent();
        setGuessDeg((d) => (d + 0.5) % 360);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // Smooth 120fps Spring-Eased Gyroscope Canvas
  useEffect(() => {
    if (phase === 'idle') return;
    let raf = 0;

    const frame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const size = 290;
        const ctx = prepareCanvas(canvas, size, size);
        if (ctx) {
          ctx.clearRect(0, 0, size, size);
          const cx = size / 2;
          const cy = size / 2;

          // Shortest-arc circular spring interpolation
          let delta = ((targetDegRef.current - visualDegRef.current + 540) % 360) - 180;
          visualDegRef.current = (visualDegRef.current + delta * 0.28 + 360) % 360;

          // Outer dial face & concentric rings
          ctx.fillStyle = '#0E0D0B';
          ctx.strokeStyle = '#FFF6E5';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 122, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,246,229,0.14)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 78, 0, Math.PI * 2);
          ctx.stroke();

          // 72 precision compass ticks
          for (let i = 0; i < 72; i++) {
            const deg = i * 5;
            const rad = (deg * Math.PI) / 180;
            const major = deg % 30 === 0;
            const r1 = major ? 109 : 116;
            const r2 = 122;
            ctx.strokeStyle = major ? 'rgba(255,246,229,0.55)' : 'rgba(255,246,229,0.2)';
            ctx.lineWidth = major ? 2 : 1.2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
            ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
            ctx.stroke();
          }

          const s = specRef.current;
          const drawRay = (deg: number, radius: number, color: string, width: number, dashed = false) => {
            const rad = (deg * Math.PI) / 180;
            const tx = cx + Math.cos(rad) * radius;
            const ty = cy + Math.sin(rad) * radius;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            if (dashed) ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            if (!dashed) {
              ctx.fillStyle = color;
              ctx.strokeStyle = '#0E0D0B';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(tx, ty, 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          };

          // Optical decoys during study
          if (phaseRef.current === 'study') {
            drawRay(s.decoy_deg_a, 78, 'rgba(255,115,230,0.45)', 2, true);
            drawRay(s.decoy_deg_b, 78, 'rgba(255,115,230,0.45)', 2, true);
          }

          // Shaded error wedge on reveal
          if (phaseRef.current === 'reveal') {
            const a1 = (s.reference_deg * Math.PI) / 180;
            const a2 = (visualDegRef.current * Math.PI) / 180;
            const diff = ((visualDegRef.current - s.reference_deg + 540) % 360) - 180;
            ctx.save();
            ctx.fillStyle = 'rgba(61, 255, 174, 0.24)';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, 102, a1, a2, diff < 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Target ray
          if (phaseRef.current === 'study' || phaseRef.current === 'reveal') {
            drawRay(s.reference_deg, 104, '#3DFFAE', 4.5);
          }

          // User rotating ray
          if (phaseRef.current === 'adjust' || phaseRef.current === 'reveal') {
            drawRay(visualDegRef.current, 104, '#D9FF00', 4);
          }

          // Center pin
          ctx.fillStyle = '#FFF6E5';
          ctx.strokeStyle = '#0E0D0B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
    const next = generateAngleSpec(difficulty);
    setSpec(next);
    const initDeg = Math.round(Math.random() * 359);
    setGuessDeg(initDeg);
    visualDegRef.current = initDeg;
    setScore(null);
    setPhase('study');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPhase('adjust'), next.flash_ms);
  };

  const updateAngleFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'adjust' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(e.clientY - cy, e.clientX - cx);
    const deg = Math.round(((((rad * 180) / Math.PI) + 360) % 360) * 2) / 2;
    if (Math.abs(deg - lastDetentDegRef.current) >= 3) {
      soundEngine.dialDetent();
      lastDetentDegRef.current = deg;
    }
    setGuessDeg(deg);
  };

  const lockAngle = () => {
    if (phase !== 'adjust') return;
    const pts = scorePerceptAngle(guessDeg, spec.reference_deg);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);
    setPhase('reveal');

    if (!isDaily) {
      const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete?.({
          rawValue: pts,
          durationMs,
          metadata: { guess_deg: guessDeg, target_deg: spec.reference_deg, difficulty },
        });
      }, 1600);
    }
  };

  return (
    <div className="rounded-3xl arena-stage p-5 sm:p-7 min-h-[420px] flex flex-col justify-between animate-stage-enter">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00D4FF] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] rotate-3 flex items-center justify-center text-[#0E0D0B]">
            <Compass className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Angle Match</h3>
            <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
              Memorize the green vector past decoy lines, then swing the dial back to its exact angle.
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
            Show Target Angle
          </button>
        </div>
      ) : (
        <>
          <div className="flex justify-center my-auto">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateAngleFromPointer(e);
              }}
              onPointerMove={(e) => e.buttons === 1 && updateAngleFromPointer(e)}
              style={{ width: '290px', height: '290px' }}
              className="cursor-grab active:cursor-grabbing touch-none select-none"
            />
          </div>

          {phase === 'study' && (
            <div className="text-center text-xs uppercase tracking-[0.2em] text-[#3DFFAE] font-extrabold">
              Encoding Orientation...
            </div>
          )}

          {phase === 'adjust' && (
            <div className="space-y-3 pt-2">
              <div className="text-center text-xs text-[#FFF6E5]/70">
                Drag smoothly around dial or nudge with ← / → arrow keys
              </div>
              <button
                type="button"
                onClick={lockAngle}
                className="w-full py-3 btn-primary text-xs cursor-pointer"
              >
                Lock Vector ({guessDeg.toFixed(1)}°)
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-3 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-5 text-sm font-mono-tabular">
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Yours</span>
                  <span className="text-[#D9FF00] font-extrabold text-xl">{guessDeg.toFixed(1)}°</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Target</span>
                  <span className="text-[#3DFFAE] font-extrabold text-xl">{spec.reference_deg.toFixed(1)}°</span>
                </div>
                <div>
                  <span className="text-[#FFF6E5]/60 text-xs block">Score</span>
                  <span className="text-[#FFF6E5] font-extrabold text-xl">{score.toFixed(1)} pts</span>
                </div>
              </div>

              {isDaily && onDailyAnswer && (
                <button
                  type="button"
                  onClick={() => onDailyAnswer(guessDeg)}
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
