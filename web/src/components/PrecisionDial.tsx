import { useEffect, useRef } from 'react';
import { soundEngine } from '../lib/audio';

interface PrecisionDialProps {
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (val: number) => void;
}

/** Smooth 120fps spring-interpolated scrolling ruler dial (replaces stiff HTML sliders). */
export function PrecisionDial({
  value,
  min,
  max,
  unit = 'nodes',
  onChange,
}: PrecisionDialProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startValRef = useRef(value);
  const visualValRef = useRef(value);
  const targetValRef = useRef(value);
  const lastSoundRef = useRef(value);

  targetValRef.current = value;

  useEffect(() => {
    let raf = 0;
    const step = () => {
      const diff = targetValRef.current - visualValRef.current;
      visualValRef.current += diff * 0.28;
      if (rulerRef.current) {
        // Shift ruler ticks smoothly beneath fixed center reticle (14px per unit)
        const offsetPx = -(visualValRef.current - min) * 14;
        rulerRef.current.style.transform = `translate3d(${offsetPx}px, 0, 0)`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [min]);

  const commitValue = (nextRaw: number) => {
    const clamped = Math.max(min, Math.min(max, Math.round(nextRaw)));
    if (clamped !== lastSoundRef.current) {
      soundEngine.dialDetent();
      lastSoundRef.current = clamped;
    }
    onChange(clamped);
  };

  const ticks = [];
  for (let n = min; n <= max; n++) {
    const major = n % 5 === 0;
    ticks.push(
      <div
        key={n}
        style={{ width: '14px' }}
        className="shrink-0 flex flex-col items-center justify-end h-11 select-none"
      >
        {major && (
          <span
            className={`text-[10px] font-mono-tabular text-zinc-500 mb-1 transition-opacity duration-100 ${
              Math.abs(n - value) <= 1 ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {n}
          </span>
        )}
        <span
          className={`w-[2px] rounded-full ${
            major ? 'h-4 bg-[#FFF6E5]/75' : 'h-2 bg-[#FFF6E5]/25'
          }`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 select-none">
      {/* Tactile Arcade Readout Pill */}
      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => commitValue(value - 5)}
          className="px-3 py-1.5 rounded-xl bg-[#221E18] hover:bg-[#D9FF00] hover:text-[#0E0D0B] border-2 border-[#FFF6E5]/20 text-xs font-mono-tabular font-bold text-[#FFF6E5] cursor-pointer transition"
        >
          -5
        </button>
        <button
          type="button"
          onClick={() => commitValue(value - 1)}
          className="px-3 py-1.5 rounded-xl bg-[#221E18] hover:bg-[#D9FF00] hover:text-[#0E0D0B] border-2 border-[#FFF6E5]/20 text-xs font-mono-tabular font-bold text-[#FFF6E5] cursor-pointer transition"
        >
          -1
        </button>

        <div className="px-5 py-1.5 rounded-2xl bg-[#FFF6E5] border-[2.5px] border-[#0E0D0B] shadow-[3px_3px_0px_#D9FF00] min-w-[130px] text-center">
          <span className="text-2xl font-display font-extrabold font-mono-tabular text-[#0E0D0B]">
            {value}
          </span>
          <span className="text-xs text-[#FF4D2E] ml-1.5 font-extrabold uppercase">{unit}</span>
        </div>

        <button
          type="button"
          onClick={() => commitValue(value + 1)}
          className="px-3 py-1.5 rounded-xl bg-[#221E18] hover:bg-[#D9FF00] hover:text-[#0E0D0B] border-2 border-[#FFF6E5]/20 text-xs font-mono-tabular font-bold text-[#FFF6E5] cursor-pointer transition"
        >
          +1
        </button>
        <button
          type="button"
          onClick={() => commitValue(value + 5)}
          className="px-3 py-1.5 rounded-xl bg-[#221E18] hover:bg-[#D9FF00] hover:text-[#0E0D0B] border-2 border-[#FFF6E5]/20 text-xs font-mono-tabular font-bold text-[#FFF6E5] cursor-pointer transition"
        >
          +5
        </button>
      </div>

      {/* Smooth Scrolling Micrometer Ruler */}
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          startXRef.current = e.clientX;
          startValRef.current = value;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - startXRef.current;
          commitValue(startValRef.current - dx / 14);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onWheel={(e) => {
          e.preventDefault();
          commitValue(value + (e.deltaY > 0 ? 1 : -1));
        }}
        style={{
          WebkitMaskImage:
            'linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%)',
          maskImage:
            'linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%)',
        }}
        className="relative h-14 rounded-2xl bg-[#0E0D0B] border-2 border-[#FFF6E5]/20 overflow-hidden cursor-grab active:cursor-grabbing touch-none"
      >
        {/* Fixed center acid-lime needle */}
        <div className="pointer-events-none absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[2.5px] bg-[#D9FF00] z-10" />
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 w-3 h-2.5 rounded-b-md bg-[#D9FF00] z-10" />

        {/* Gliding tick tape */}
        <div
          ref={rulerRef}
          className="absolute top-1.5 left-1/2 flex items-end will-change-transform"
          style={{ marginLeft: '-7px' }}
        >
          {ticks}
        </div>
      </div>
    </div>
  );
}
