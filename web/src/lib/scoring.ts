import type { DailyEvaluation } from '../types/api';

export function scorePerceptCount(guess: number, actual: number): number {
  if (guess <= 0 || actual <= 0) return 0;
  const relErr = Math.abs(guess - actual) / Math.max(actual, 1);
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-4.1 * Math.pow(relErr, 1.35)) * 10) / 10));
}

export function scorePerceptTrack(guessNorm: number, actualNorm: number): number {
  const err = Math.abs(guessNorm - actualNorm);
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-8.5 * Math.pow(err, 1.18)) * 10) / 10));
}

export function scorePerceptAngle(guessDeg: number, actualDeg: number): number {
  const diff = (((guessDeg - actualDeg) % 360) + 360) % 360;
  const angularErr = Math.min(diff, 360 - diff);
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-0.042 * Math.pow(angularErr, 1.15)) * 10) / 10));
}

export function scorePerceptTempo(tapIntervalsMs: number[], targetPeriodMs: number): number {
  if (!tapIntervalsMs.length || targetPeriodMs <= 100) return 0;
  const relErrors = tapIntervalsMs.map((v) => Math.abs(v - targetPeriodMs) / targetPeriodMs);
  const meanErr = relErrors.reduce((a, b) => a + b, 0) / relErrors.length;
  const rmsErr = Math.sqrt(relErrors.reduce((a, b) => a + b * b, 0) / relErrors.length);
  const blended = 0.6 * meanErr + 0.4 * rmsErr;
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-5.2 * Math.pow(blended, 1.15)) * 10) / 10));
}

export function scorePerceptSplit(guessPct: number, actualPct: number): number {
  const err = Math.abs(guessPct - actualPct);
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-0.075 * Math.pow(err, 1.15)) * 10) / 10));
}

/** Exact fixed-step trajectory simulator mirroring crates/human-benchmark-v2-core/src/daily.rs */
export function simulateTrackTrajectory(params: {
  start_x: number;
  start_y: number;
  vx: number;
  vy: number;
  gravity: number;
  bounce_top: boolean;
}): { points: Array<{ x: number; y: number }>; impactY: number } {
  const dt = 1 / 120;
  let x = params.start_x;
  let y = params.start_y;
  let vx = params.vx;
  let vy = params.vy;
  const points: Array<{ x: number; y: number }> = [{ x, y }];

  for (let i = 0; i < 1000; i++) {
    vy += params.gravity * dt;
    x += vx * dt;
    y += vy * dt;
    if (params.bounce_top) {
      if (y < 0.08) {
        y = 0.08 + (0.08 - y);
        vy = Math.abs(vy) * 0.92;
      } else if (y > 0.92) {
        y = 0.92 - (y - 0.92);
        vy = -Math.abs(vy) * 0.92;
      }
    }
    points.push({ x, y });
    if (x >= 0.94) break;
  }

  return {
    points,
    impactY: Math.max(0.08, Math.min(0.92, y)),
  };
}

export function ageBracket(age: number | null | undefined): string {
  if (age === null || age === undefined) return 'Unknown';
  if (age < 18) return '<18';
  if (age <= 24) return '18-24';
  if (age <= 34) return '25-34';
  if (age <= 44) return '35-44';
  return '45+';
}

export function rankColor(grade: string): string {
  switch (grade) {
    case 'S+':
      return 'bg-[#00D4FF] text-[#0E0D0B] border-[#0E0D0B]';
    case 'S':
      return 'bg-[#D9FF00] text-[#0E0D0B] border-[#0E0D0B]';
    case 'A':
      return 'bg-[#3DFFAE] text-[#0E0D0B] border-[#0E0D0B]';
    case 'B':
      return 'bg-[#FF73E6] text-[#0E0D0B] border-[#0E0D0B]';
    case 'C':
      return 'bg-[#FF4D2E] text-[#FFF6E5] border-[#0E0D0B]';
    default:
      return 'bg-[#2A251F] text-[#FFF6E5] border-[#FFF6E5]/30';
  }
}

export function formatRawMetric(raw: number, unit: string): string {
  if (unit === 'ms' || unit === 'ms/target') {
    return `${Math.round(raw)} ${unit}`;
  }
  if (unit === 'pts') {
    return `${raw.toFixed(1)} ${unit}`;
  }
  return `${Math.round(raw)} ${unit}`;
}

export function buildDailyShareText(
  evalData: DailyEvaluation,
  streak: number,
  percentile?: number
): string {
  const breakdown = evalData.rounds
    .map((r) => `${r.emoji} ${r.name.split(' ')[1] ?? r.name}: ${r.score.toFixed(1)}`)
    .join('\n');
  const pctLine = percentile ? ` | Top ${(100 - percentile).toFixed(1)}%` : '';
  return [
    `HUMAN BENCHMARK v2 // DAILY #${evalData.challenge_number} (${evalData.day_utc})`,
    `Score: ${evalData.total_score.toFixed(1)} / 100 [Rank ${evalData.rank_grade}]`,
    `${evalData.emoji_grid}`,
    breakdown,
    `Streak: ${streak}d${pctLine}`,
  ].join('\n');
}
