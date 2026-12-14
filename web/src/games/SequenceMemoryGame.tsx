import { useCallback, useEffect, useRef, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

const PAD_COLORS = [
  'bg-cyan-400 border-cyan-200 shadow-[0_0_32px_rgba(6,229,255,0.7)]',
  'bg-sky-400 border-sky-200 shadow-[0_0_32px_rgba(56,189,248,0.7)]',
  'bg-violet-400 border-violet-200 shadow-[0_0_32px_rgba(167,139,250,0.7)]',
  'bg-emerald-400 border-emerald-200 shadow-[0_0_32px_rgba(52,211,153,0.7)]',
  'bg-amber-400 border-amber-200 shadow-[0_0_32px_rgba(251,191,36,0.7)]',
  'bg-pink-400 border-pink-200 shadow-[0_0_32px_rgba(244,114,182,0.7)]',
  'bg-teal-400 border-teal-200 shadow-[0_0_32px_rgba(45,212,191,0.7)]',
  'bg-indigo-400 border-indigo-200 shadow-[0_0_32px_rgba(129,140,248,0.7)]',
  'bg-lime-400 border-lime-200 shadow-[0_0_32px_rgba(163,230,53,0.7)]',
];

const KEY_TO_PAD: Record<string, number> = {
  '1': 0, '2': 1, '3': 2,
  '4': 3, '5': 4, '6': 5,
  '7': 6, '8': 7, '9': 8,
  q: 0, w: 1, e: 2,
  a: 3, s: 4, d: 5,
  z: 6, x: 7, c: 8,
};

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

    const stepMs = Math.max(290, 520 - seq.length * 14);
    seq.forEach((tile, idx) => {
      const startAt = 300 + idx * stepMs;
      timersRef.current.push(
        window.setTimeout(() => {
          setLitTile(tile);
          soundEngine.chime(tile);
        }, startAt)
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setLitTile(null);
        }, startAt + stepMs * 0.65)
      );
    });

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('input');
      }, 330 + seq.length * stepMs)
    );
  };

  const startGame = async () => {
    soundEngine.tick(760);
    await onBeginRun();
    runStartRef.current = performance.now();
    const seq = [Math.floor(Math.random() * 9)];
    setSequence(seq);
    playSequence(seq);
  };

  const handleTileTap = useCallback(
    (tile: number) => {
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
        const reached = Math.max(1, sequence.length);
        const durationMs = Math.max(1600, Math.round(performance.now() - runStartRef.current));
        window.setTimeout(() => {
          onComplete({
            rawValue: reached,
            durationMs,
            metadata: { sequence_length: sequence.length },
          });
        }, 360);
      }
    },
    [phase, sequence, userStep, onComplete]
  );

  useEffect(() => {
    if (phase !== 'input') return;
    const onKey = (e: KeyboardEvent) => {
      const idx = KEY_TO_PAD[e.key.toLowerCase()];
      if (idx !== undefined) {
        e.preventDefault();
        handleTileTap(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleTileTap]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-zinc-400">
          Sequence Level:{' '}
          <span className="font-mono-tabular font-bold text-violet-300 text-sm">
            {sequence.length || 1}
          </span>
        </span>
        {phase !== 'idle' && (
          <div className="flex items-center gap-1.5">
            {sequence.map((_, idx) => (
              <span
                key={idx}
                className={`w-2 h-2 rounded-full transition ${
                  idx < userStep ? 'bg-violet-400' : 'bg-white/15'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div
        className={`rounded-3xl arena-stage p-6 sm:p-10 flex flex-col items-center justify-center min-h-[410px] transition-colors ${
          phase === 'input' ? 'border-violet-400/35' : ''
        }`}
      >
        {phase === 'idle' ? (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center text-violet-300">
              <Grid3X3 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-white">Harmonic Pad Synth</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto mt-1.5">
                Each pad sings a unique pentatonic pitch. Echo the sequence by clicking or pressing keys{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-tabular text-xs">1–9</kbd>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-7 py-3 rounded-xl bg-violet-400 text-zinc-950 font-bold text-sm shadow-lg shadow-violet-500/25 cursor-pointer hover:brightness-105 transition"
            >
              Begin Sequence
            </button>
          </div>
        ) : (
          <div className="space-y-4 w-full max-w-[330px]">
            <div className="text-center text-xs uppercase tracking-[0.2em] font-semibold text-zinc-400">
              {phase === 'showing' ? 'Listen & Watch' : 'Echo Pattern'}
            </div>
            <div className="grid grid-cols-3 gap-3.5 aspect-square">
              {Array.from({ length: 9 }).map((_, idx) => {
                const isLit = litTile === idx;
                const isBad = badTile === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={phase !== 'input'}
                    onPointerDown={() => handleTileTap(idx)}
                    className={`rounded-2xl border-2 transition-all duration-100 flex items-center justify-center font-mono-tabular text-xs cursor-pointer ${
                      isBad
                        ? 'bg-rose-500 border-rose-200 scale-95 shadow-[0_0_30px_rgba(244,63,94,0.8)] animate-shake text-white'
                        : isLit
                        ? `${PAD_COLORS[idx]} scale-95 text-zinc-950 font-bold`
                        : 'bg-white/[0.04] border-white/[0.09] hover:bg-white/[0.09] text-zinc-600'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
