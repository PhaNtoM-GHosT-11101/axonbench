import { useEffect, useRef, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

export function SequenceMemoryGame({ onBeginRun, onComplete }: Props) {
  const [phase, setPhase] = useState<'idle' | 'showing' | 'input'>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState(0);
  const [litTile, setLitTile] = useState<number | null>(null);
  const [badTile, setBadTile] = useState<number | null>(null);

  const runStartRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const playSequence = (seq: number[]) => {
    clearTimers();
    setPhase('showing');
    setUserStep(0);
    setLitTile(null);

    const stepMs = Math.max(320, 560 - seq.length * 14);
    seq.forEach((tile, idx) => {
      const startAt = 320 + idx * stepMs;
      timersRef.current.push(
        window.setTimeout(() => {
          setLitTile(tile);
          soundEngine.chime(tile);
        }, startAt)
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setLitTile(null);
        }, startAt + stepMs * 0.68)
      );
    });

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('input');
      }, 360 + seq.length * stepMs)
    );
  };

  const startGame = async () => {
    soundEngine.tick(720);
    await onBeginRun();
    runStartRef.current = performance.now();
    const first = Math.floor(Math.random() * 9);
    const seq = [first];
    setSequence(seq);
    playSequence(seq);
  };

  const handleTileTap = (tile: number) => {
    if (phase !== 'input') return;
    if (sequence[userStep] === tile) {
      soundEngine.chime(tile);
      setLitTile(tile);
      window.setTimeout(() => setLitTile((cur) => (cur === tile ? null : cur)), 160);

      const nextStep = userStep + 1;
      if (nextStep >= sequence.length) {
        const nextSeq = [...sequence, Math.floor(Math.random() * 9)];
        setSequence(nextSeq);
        playSequence(nextSeq);
      } else {
        setUserStep(nextStep);
      }
    } else {
      soundEngine.error();
      setBadTile(tile);
      const reachedLevel = Math.max(1, sequence.length);
      const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
      window.setTimeout(() => {
        onComplete({
          rawValue: reachedLevel,
          durationMs,
          metadata: { sequence_length: sequence.length },
        });
      }, 360);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Level: <span className="font-mono-tabular text-cyan-300 font-bold text-sm">{sequence.length || 1}</span>
        </span>
        <span className="uppercase tracking-wider font-semibold text-slate-400">
          {phase === 'showing' ? 'Watch Pattern...' : phase === 'input' ? 'Your Turn' : 'Ready'}
        </span>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0B101D] p-6 sm:p-10 flex flex-col items-center justify-center min-h-[390px]">
        {phase === 'idle' ? (
          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
              <Grid3X3 className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-2xl text-white">Signal Sequence</h3>
            <p className="text-sm text-slate-300 max-w-md">
              Watch and listen to the harmonic light sequence, then repeat it cleanly in exact order.
            </p>
            <button
              type="button"
              onClick={() => void startGame()}
              className="mt-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-400 to-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Start Sequence
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-[320px] aspect-square">
            {Array.from({ length: 9 }).map((_, idx) => {
              const isLit = litTile === idx;
              const isBad = badTile === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'input'}
                  onPointerDown={() => handleTileTap(idx)}
                  className={`rounded-2xl border transition-all duration-100 cursor-pointer ${
                    isBad
                      ? 'bg-rose-500 border-rose-300 scale-95 shadow-[0_0_25px_rgba(244,63,94,0.6)]'
                      : isLit
                      ? 'bg-cyan-300 border-white scale-95 shadow-[0_0_30px_rgba(0,240,255,0.75)]'
                      : 'bg-white/[0.06] border-white/[0.1] hover:bg-white/[0.1]'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
