import type { DistributionReport } from '../types/api';

interface BellCurveChartProps {
  distribution: DistributionReport;
  userValue?: number;
  accentColor?: string;
}

export function BellCurveChart({
  distribution,
  userValue,
  accentColor = '#00F0FF',
}: BellCurveChartProps) {
  const { bins, domain_min, domain_max } = (() => {
    const b = distribution.bins;
    return {
      bins: b,
      domain_min: b[0]?.start ?? 0,
      domain_max: b[b.length - 1]?.end ?? 100,
    };
  })();

  if (!bins.length) return null;

  const width = 560;
  const height = 168;
  const padL = 16;
  const padR = 16;
  const padT = 22;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxCount = Math.max(...bins.map((b) => b.count), 1);

  const points = bins.map((bin, i) => {
    const x = padL + ((i + 0.5) / bins.length) * plotW;
    const y = padT + plotH - (bin.count / maxCount) * plotH;
    return { x, y, bin };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const valueToX = (val: number) => {
    const clamped = Math.max(domain_min, Math.min(domain_max, val));
    const t = (clamped - domain_min) / Math.max(domain_max - domain_min, 1e-6);
    return padL + t * plotW;
  };

  const userX = userValue !== undefined ? valueToX(userValue) : null;
  const medianX = valueToX(distribution.median);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="bellAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Baseline */}
        <line
          x1={padL}
          y1={padT + plotH}
          x2={padL + plotW}
          y2={padT + plotH}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />

        {/* Histogram subtle bars */}
        {bins.map((bin, idx) => {
          const bx = padL + (idx / bins.length) * plotW;
          const bw = Math.max(1.5, plotW / bins.length - 1);
          const bh = (bin.count / maxCount) * plotH;
          return (
            <rect
              key={idx}
              x={bx}
              y={padT + plotH - bh}
              width={bw}
              height={bh}
              rx={1}
              fill="rgba(255,255,255,0.06)"
            />
          );
        })}

        {/* Smooth density fill + curve */}
        <path d={areaPath} fill="url(#bellAreaGrad)" />
        <path d={linePath} fill="none" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />

        {/* Median marker */}
        <line
          x1={medianX}
          y1={padT + 4}
          x2={medianX}
          y2={padT + plotH}
          stroke="rgba(148,163,184,0.45)"
          strokeDasharray="3 3"
          strokeWidth="1.2"
        />
        <text
          x={medianX}
          y={padT + plotH + 16}
          textAnchor="middle"
          className="fill-slate-400 text-[10px] font-mono-tabular"
        >
          Median {distribution.median}
        </text>

        {/* User marker */}
        {userX !== null && userValue !== undefined && (
          <g>
            <line
              x1={userX}
              y1={padT - 2}
              x2={userX}
              y2={padT + plotH}
              stroke="#10F48B"
              strokeWidth="2.2"
            />
            <circle cx={userX} cy={padT + 4} r="5" fill="#10F48B" stroke="#07090F" strokeWidth="2" />
            <rect
              x={Math.min(Math.max(userX - 34, padL), width - padR - 68)}
              y={2}
              width="68"
              height="16"
              rx="4"
              fill="#10F48B"
            />
            <text
              x={Math.min(Math.max(userX, padL + 34), width - padR - 34)}
              y={13}
              textAnchor="middle"
              className="fill-[#04120B] text-[10px] font-bold font-mono-tabular"
            >
              YOU
            </text>
          </g>
        )}

        {/* Domain bounds */}
        <text x={padL} y={padT + plotH + 16} textAnchor="start" className="fill-slate-500 text-[10px] font-mono-tabular">
          {domain_min} {distribution.unit}
        </text>
        <text x={padL + plotW} y={padT + plotH + 16} textAnchor="end" className="fill-slate-500 text-[10px] font-mono-tabular">
          {domain_max} {distribution.unit}
        </text>
      </svg>
    </div>
  );
}
