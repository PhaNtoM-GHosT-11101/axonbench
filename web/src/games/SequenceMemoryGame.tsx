import { useCallback, useEffect, useRef, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import type { GameCompletion } from './ReactionTimeGame';

interface Props {
  onBeginRun: () => Promise<void>;
  onComplete: (res: GameCompletion) => void;
}

const PAD_COLORS = [
  'bg-[#D9FF00] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#00D4FF] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#8F4FFF] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#3DFFAE] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#FF4D2E] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#FF73E6] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#2E5BFF] border-[#0E0D0B] shadow-[4px_4px_0px_#FFF6E5]',
  'bg-[#FFF6E5] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00]',
  'bg-[#D9FF00] border-[#0E0D0B] shadow-[4px_4px_0px_#FF73E6]',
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
        <span className="px-3 py-1 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15 text-[#FFF6E5] font-bold">
          Sequence Level:{' '}
          <span className="font-mono-tabular font-extrabold text-[#D9FF00] text-sm">
            {sequence.length || 1}
          </span>
        </span>
        {phase !== 'idle' && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#221E18] border-2 border-[#FFF6E5]/15">
            {sequence.map((_, idx) => (
              <span
                key={idx}
                className={`w-2.5 h-2.5 rounded-full border border-[#0E0D0B] transition ${
                  idx < userStep ? 'bg-[#D9FF00]' : 'bg-[#FFF6E5]/20'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div
        className={`rounded-3xl arena-stage p-6 sm:p-10 flex flex-col items-center justify-center min-h-[410px] transition-colors animate-stage-enter ${
          phase === 'input' ? 'ring-2 ring-[#D9FF00]' : ''
        }`}
      >
        {phase === 'idle' ? (
          <div className="text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FF73E6] border-[2.5px] border-[#0E0D0B] shadow-[4px_4px_0px_#D9FF00] -rotate-3 flex items-center justify-center text-[#0E0D0B]">
              <Grid3X3 className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-3xl text-[#FFF6E5]">Sequence Memory</h3>
              <p className="text-xs text-[#FFF6E5]/75 max-w-md mx-auto mt-1.5">
                Watch and hear the MPC drum pads light up, then echo the beat (clicks or keys{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#FFF6E5]/15 font-mono-tabular text-[#D9FF00]">1–9</kbd>).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startGame()}
              className="px-8 py-3 btn-primary text-sm cursor-pointer"
            >
              Start Sequence
            </button>
          </div>
        ) : (
          <div className="space-y-4 w-full max-w-[330px]">
            <div className="text-center text-xs uppercase tracking-[0.2em] font-mono-tabular font-bold text-[#FFF6E5]/65">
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
                    className={`rounded-2xl border-[2.5px] transition-all duration-100 flex items-center justify-center font-mono-tabular text-sm font-extrabold cursor-pointer ${
                      isBad
                        ? 'bg-[#FF4D2E] border-[#0E0D0B] scale-95 animate-shake text-[#FFF6E5]'
                        : isLit
                        ? `${PAD_COLORS[idx]} scale-95 text-[#0E0D0B]`
                        : 'bg-[#26221C] border-[#0E0D0B] shadow-[inset_0_-3px_0_rgba(0,0,0,0.55)] hover:bg-[#332E26] text-[#FFF6E5]/35'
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
