import { useEffect, useRef, useState } from 'react';
import { Compass } from 'lucide-react';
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
}

function generateAngleSpec(): AngleSpec {
  const ref = Math.round((10 + Math.random() * 340) * 10) / 10;
  return {
    reference_deg: ref,
    decoy_deg_a: (ref + 22 + Math.random() * 30) % 360,
    decoy_deg_b: (ref - 22 - Math.random() * 30 + 360) % 360,
    flash_ms: 1450,
  };
}

export function PerceptAngleGame({ dailySpec, onDailyAnswer, onBeginRun, onComplete }: Props) {
  const isDaily = Boolean(dailySpec);
  const [phase, setPhase] = useState<'idle' | 'study' | 'adjust' | 'reveal'>(
    isDaily ? 'study' : 'idle'
  );
  const [spec, setSpec] = useState<AngleSpec>(() => dailySpec ?? generateAngleSpec());
  const [guessDeg, setGuessDeg] = useState<number>(90);
  const [score, setScore] = useState<number | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const runStartRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (dailySpec) {
      setSpec(dailySpec);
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

  const startStandalone = async () => {
    soundEngine.tick(720);
    if (onBeginRun) await onBeginRun();
    runStartRef.current = performance.now();
    const next = generateAngleSpec();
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
    const deg = (((rad * 180) / Math.PI) + 360) % 360;
    setGuessDeg(Math.round(deg * 10) / 10);
  };

  const lockAngle = () => {
    if (phase !== 'adjust') return;
    const pts = scorePerceptAngle(guessDeg, spec.reference_deg);
    setScore(pts);
    soundEngine.fanfare(pts >= 85);

    if (isDaily && onDailyAnswer) {
      onDailyAnswer(guessDeg);
      return;
    }

    setPhase('reveal');
    const durationMs = Math.max(1350, Math.round(performance.now() - runStartRef.current));
    window.setTimeout(() => {
      onComplete?.({
        rawValue: pts,
        durationMs,
        metadata: { guess_deg: guessDeg, target_deg: spec.reference_deg },
      });
    }, 1450);
  };

  const polar = (deg: number, radius: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: 130 + Math.cos(rad) * radius,
      y: 130 + Math.sin(rad) * radius,
    };
  };

  const refTip = polar(spec.reference_deg, 94);
  const decoyATip = polar(spec.decoy_deg_a, 66);
  const decoyBTip = polar(spec.decoy_deg_b, 66);
  const guessTip = polar(guessDeg, 94);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-5 sm:p-7 min-h-[380px] flex flex-col justify-between">
        {phase === 'idle' ? (
          <div className="my-auto text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
              <Compass className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Vector Lock (Orientation)</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Memorize the cyan target ray angle while ignoring flanking visual decoys, then rotate your reticle to match.
            </p>
            <button
              type="button"
              onClick={() => void startStandalone()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Show Target Vector
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center">
              <svg
                ref={svgRef}
                width={260}
                height={260}
                viewBox="0 0 260 260"
                onPointerDown={updateAngleFromPointer}
                onPointerMove={(e) => e.buttons === 1 && updateAngleFromPointer(e)}
                className="cursor-crosshair touch-none select-none"
              >
                <circle cx="130" cy="130" r="105" fill="rgba(0,0,0,0.4)" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <circle cx="130" cy="130" r="5" fill="#fff" />

                {/* Decoy context rays */}
                {phase === 'study' && (
                  <>
                    <line x1="130" y1="130" x2={decoyATip.x} y2={decoyATip.y} stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeDasharray="4 4" />
                    <line x1="130" y1="130" x2={decoyBTip.x} y2={decoyBTip.y} stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeDasharray="4 4" />
                  </>
                )}

                {/* Reference vector */}
                {(phase === 'study' || phase === 'reveal') && (
                  <>
                    <line x1="130" y1="130" x2={refTip.x} y2={refTip.y} stroke="#00F0FF" strokeWidth="4" strokeLinecap="round" />
                    <circle cx={refTip.x} cy={refTip.y} r="6" fill="#00F0FF" />
                  </>
                )}

                {/* User guess vector */}
                {(phase === 'adjust' || phase === 'reveal') && (
                  <>
                    <line x1="130" y1="130" x2={guessTip.x} y2={guessTip.y} stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
                    <circle cx={guessTip.x} cy={guessTip.y} r="7" fill="#FBBF24" />
                  </>
                )}
              </svg>
            </div>

            {phase === 'study' && (
              <div className="text-center text-sm text-cyan-300 font-medium">
                Locking cyan angle into visual memory...
              </div>
            )}

            {phase === 'adjust' && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={359.5}
                    step={0.5}
                    value={guessDeg}
                    onChange={(e) => setGuessDeg(Number(e.target.value))}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                  <span className="w-16 text-right font-mono-tabular font-bold text-amber-300">
                    {guessDeg.toFixed(1)}°
                  </span>
                </div>
                <button
                  type="button"
                  onClick={lockAngle}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Lock Orientation ({guessDeg.toFixed(1)}°)
                </button>
              </div>
            )}

            {phase === 'reveal' && score !== null && (
              <div className="text-center text-xs font-mono-tabular text-slate-300">
                <span className="text-amber-300">Yours: {guessDeg.toFixed(1)}°</span> •{' '}
                <span className="text-cyan-300">Target: {spec.reference_deg.toFixed(1)}°</span> •{' '}
                <span className="text-emerald-300 font-bold">{score.toFixed(1)} pts</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
