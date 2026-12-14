import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { soundEngine } from '../lib/audio';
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

  const svgRef = useRef<SVGSVGElement>(null);
  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);
  const lastDetentDegRef = useRef<number>(90);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
      setGuessDeg(Math.round(Math.random() * 359));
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

  const startStandalone = async () => {
    soundEngine.tick(760);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const next = generateAngleSpec(difficulty);
    setSpec(next);
    setGuessDeg(Math.round(Math.random() * 359));
    setScore(null);
    setPhase('study');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPhase('adjust'), next.flash_ms);
  };

  const updateAngleFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (phase !== 'adjust' || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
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
          metadata: { guess_deg: guessDeg, target_deg: spec.reference_deg },
        });
      }, 1600);
    }
  };

  const polar = (deg: number, radius: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: 140 + Math.cos(rad) * radius,
      y: 140 + Math.sin(rad) * radius,
    };
  };

  const refTip = polar(spec.reference_deg, 102);
  const decoyATip = polar(spec.decoy_deg_a, 74);
  const decoyBTip = polar(spec.decoy_deg_b, 74);
  const guessTip = polar(guessDeg, 102);

  return (
    <div className="rounded-[4px] arena-stage p-5 sm:p-7 min-h-[410px] flex flex-col justify-between">
      {phase === 'idle' ? (
        <div className="my-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-[4px] bg-[#28DCFF]/10 border border-[#28DCFF]/35 flex items-center justify-center text-[#28DCFF]">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-mono-tabular font-bold text-2xl text-white">Angle Match</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto mt-1.5">
              Memorize the target vector past decoy lines, then rotate the gyroscope dial to match.
            </p>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            {(['normal', 'hard', 'extreme'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-3 py-1 rounded-[3px] text-[11px] font-mono-tabular uppercase border cursor-pointer ${
                  difficulty === d
                    ? 'border-[#28DCFF] text-[#28DCFF] bg-[#28DCFF]/10 font-bold'
                    : 'border-white/[0.12] text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void startStandalone()}
            className="px-7 py-2.5 btn-primary text-xs cursor-pointer"
          >
            Show Target Angle
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center my-auto">
            <svg
              ref={svgRef}
              width={280}
              height={280}
              viewBox="0 0 280 280"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updateAngleFromPointer(e);
              }}
              onPointerMove={(e) => e.buttons === 1 && updateAngleFromPointer(e)}
              className="cursor-grab active:cursor-grabbing touch-none select-none"
            >
              {/* Gyro outer rings & 72 precision ticks */}
              <circle cx="140" cy="140" r="118" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
              <circle cx="140" cy="140" r="76" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
              {Array.from({ length: 72 }).map((_, i) => {
                const deg = i * 5;
                const major = deg % 30 === 0;
                const p1 = polar(deg, major ? 108 : 113);
                const p2 = polar(deg, 118);
                return (
                  <line
                    key={i}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={major ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)'}
                    strokeWidth={major ? 1.5 : 1}
                  />
                );
              })}

              {/* Optical bias decoys */}
              {phase === 'study' && (
                <>
                  <line x1="140" y1="140" x2={decoyATip.x} y2={decoyATip.y} stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeDasharray="4 4" />
                  <line x1="140" y1="140" x2={decoyBTip.x} y2={decoyBTip.y} stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeDasharray="4 4" />
                </>
              )}

              {/* True vector */}
              {(phase === 'study' || phase === 'reveal') && (
                <>
                  <line x1="140" y1="140" x2={refTip.x} y2={refTip.y} stroke="#00E59B" strokeWidth="4" strokeLinecap="round" />
                  <circle cx={refTip.x} cy={refTip.y} r="6.5" fill="#00E59B" />
                </>
              )}

              {/* User rotating reticle */}
              {(phase === 'adjust' || phase === 'reveal') && (
                <>
                  <line x1="140" y1="140" x2={guessTip.x} y2={guessTip.y} stroke="#FFB020" strokeWidth="3.5" strokeLinecap="round" />
                  <circle cx={guessTip.x} cy={guessTip.y} r="9" fill="#FFB020" stroke="#08090E" strokeWidth="2" />
                </>
              )}

              <circle cx="140" cy="140" r="6" fill="#FFFFFF" />
            </svg>
          </div>

          {phase === 'study' && (
            <div className="text-center text-xs uppercase tracking-[0.2em] text-emerald-300 font-semibold">
              Encoding Orientation...
            </div>
          )}

          {phase === 'adjust' && (
            <div className="space-y-3 pt-2">
              <div className="text-center text-xs text-zinc-400">
                Drag directly around the gyroscope dial or tap <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular">←</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular">→</kbd>
              </div>
              <button
                type="button"
                onClick={lockAngle}
                className="w-full py-2.5 btn-primary text-xs cursor-pointer"
              >
                Lock Vector ({guessDeg.toFixed(1)}°)
              </button>
            </div>
          )}

          {phase === 'reveal' && score !== null && (
            <div className="pt-3 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-4 text-sm font-mono-tabular">
                <div>
                  <span className="text-zinc-400 text-xs block">Yours</span>
                  <span className="text-amber-300 font-bold text-lg">{guessDeg.toFixed(1)}°</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Target</span>
                  <span className="text-emerald-300 font-bold text-lg">{spec.reference_deg.toFixed(1)}°</span>
                </div>
                <div>
                  <span className="text-zinc-400 text-xs block">Precision</span>
                  <span className="text-white font-extrabold text-lg">{score.toFixed(1)} pts</span>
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
