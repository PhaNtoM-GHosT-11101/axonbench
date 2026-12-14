import type { PillarScores } from '../types/api';

interface RadarChartProps {
  pillars: PillarScores;
  size?: number;
}

const AXES: Array<{ key: keyof PillarScores; label: string }> = [
  { key: 'reflex', label: 'Reflex' },
  { key: 'precision', label: 'Precision' },
  { key: 'memory', label: 'Memory' },
  { key: 'perception', label: 'Perception' },
  { key: 'flow', label: 'Flow' },
];

export function RadarChart({ pillars, size = 280 }: RadarChartProps) {
  const cx = size / 2;
  const cy = size / 2 + 4;
  const r = size * 0.34;
  const rings = [25, 50, 75, 100];

  const pointAt = (idx: number, val: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
    const dist = (Math.max(val, 4) / 100) * r;
    return {
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
    };
  };

  const labelAt = (idx: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
    const dist = r + 26;
    return {
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
    };
  };

  const polygonPoints = AXES.map((ax, i) => {
    const pt = pointAt(i, pillars[ax.key]);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto overflow-visible">
      {rings.map((ring) => {
        const ringPts = AXES.map((_, i) => {
          const p = pointAt(i, ring);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        }).join(' ');
        return (
          <polygon
            key={ring}
            points={ringPts}
            fill="none"
            stroke="rgba(255,246,229,0.16)"
            strokeWidth="1.2"
            strokeDasharray={ring === 50 ? '3 3' : undefined}
          />
        );
      })}

      {AXES.map((_, i) => {
        const edge = pointAt(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={edge.x}
            y2={edge.y}
            stroke="rgba(255,246,229,0.18)"
            strokeWidth="1.2"
          />
        );
      })}

      <polygon
        points={polygonPoints}
        fill="#D9FF00"
        fillOpacity="0.28"
        stroke="#D9FF00"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {AXES.map((ax, i) => {
        const pt = pointAt(i, pillars[ax.key]);
        const lbl = labelAt(i);
        return (
          <g key={ax.key}>
            <circle cx={pt.x} cy={pt.y} r="5" fill="#FF73E6" stroke="#0E0D0B" strokeWidth="2" />
            <text
              x={lbl.x}
              y={lbl.y - 4}
              textAnchor="middle"
              className="fill-[#FFF6E5] text-[11px] font-display font-bold"
            >
              {ax.label}
            </text>
            <text
              x={lbl.x}
              y={lbl.y + 10}
              textAnchor="middle"
              className="fill-[#D9FF00] text-[10px] font-mono-tabular font-extrabold"
            >
              {pillars[ax.key].toFixed(0)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
