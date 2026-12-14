import type { DistributionReport } from '../types/api';

interface BellCurveChartProps {
  distribution: DistributionReport;
  userValue?: number;
  accentColor?: string;
}

export function BellCurveChart({
  distribution,
  userValue,
  accentColor = '#D9FF00',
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
  const padT = 24;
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
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.42" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Baseline */}
        <line
          x1={padL}
          y1={padT + plotH}
          x2={padL + plotW}
          y2={padT + plotH}
          stroke="rgba(255,246,229,0.28)"
          strokeWidth="2"
        />

        {/* Histogram risograph bars */}
        {bins.map((bin, idx) => {
          const bx = padL + (idx / bins.length) * plotW;
          const bw = Math.max(2, plotW / bins.length - 1.5);
          const bh = (bin.count / maxCount) * plotH;
          return (
            <rect
              key={idx}
              x={bx}
              y={padT + plotH - bh}
              width={bw}
              height={bh}
              rx={1.5}
              fill="rgba(255,246,229,0.12)"
            />
          );
        })}

        {/* Bold density fill + curve */}
        <path d={areaPath} fill="url(#bellAreaGrad)" />
        <path d={linePath} fill="none" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" />

        {/* Median marker */}
        <line
          x1={medianX}
          y1={padT + 4}
          x2={medianX}
          y2={padT + plotH}
          stroke="rgba(255,246,229,0.5)"
          strokeDasharray="4 4"
          strokeWidth="1.5"
        />
        <text
          x={medianX}
          y={padT + plotH + 17}
          textAnchor="middle"
          className="fill-[#FFF6E5]/70 text-[10px] font-mono-tabular font-bold"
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
              stroke="#3DFFAE"
              strokeWidth="2.6"
            />
            <circle cx={userX} cy={padT + 4} r="5.5" fill="#3DFFAE" stroke="#0E0D0B" strokeWidth="2.2" />
            <rect
              x={Math.min(Math.max(userX - 30, padL), width - padR - 60)}
              y={1}
              width="60"
              height="18"
              rx="6"
              fill="#3DFFAE"
              stroke="#0E0D0B"
              strokeWidth="1.8"
            />
            <text
              x={Math.min(Math.max(userX, padL + 30), width - padR - 30)}
              y={13.5}
              textAnchor="middle"
              className="fill-[#0E0D0B] text-[10px] font-extrabold font-mono-tabular"
            >
              YOU
            </text>
          </g>
        )}

        {/* Domain bounds */}
        <text x={padL} y={padT + plotH + 17} textAnchor="start" className="fill-[#FFF6E5]/55 text-[10px] font-mono-tabular">
          {domain_min} {distribution.unit}
        </text>
        <text x={padL + plotW} y={padT + plotH + 17} textAnchor="end" className="fill-[#FFF6E5]/55 text-[10px] font-mono-tabular">
          {domain_max} {distribution.unit}
        </text>
      </svg>
    </div>
  );
}
