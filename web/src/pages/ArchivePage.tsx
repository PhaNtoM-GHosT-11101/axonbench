import { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, Play } from 'lucide-react';
import { fetchProfile } from '../lib/api';
import { rankColor } from '../lib/scoring';
import type { DailyAttemptRow } from '../types/api';

interface ArchivePageProps {
  todayUtc?: string;
  onNavigate: (path: string) => void;
}

function lastNDaysUtc(baseDayUtc: string | undefined, n: number): Array<{ day: string; num: number; label: string }> {
  const base = baseDayUtc ? new Date(`${baseDayUtc}T12:00:00Z`) : new Date();
  const epoch = new Date('2026-01-01T12:00:00Z').getTime();
  const list: Array<{ day: string; num: number; label: string }> = [];

  for (let i = 0; i < n; i++) {
    const dt = new Date(base.getTime() - i * 86400_000);
    const iso = dt.toISOString().slice(0, 10);
    const num = Math.round((dt.getTime() - epoch) / 86400_000) + 1;
    const label = dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    list.push({ day: iso, num, label });
  }
  return list;
}

export function ArchivePage({ todayUtc, onNavigate }: ArchivePageProps) {
  const [attempts, setAttempts] = useState<Map<string, DailyAttemptRow>>(new Map());

  useEffect(() => {
    void fetchProfile()
      .then((prof) => {
        const m = new Map<string, DailyAttemptRow>();
        prof.recent_daily.forEach((d) => m.set(d.day_utc, d));
        setAttempts(m);
      })
      .catch(() => {});
  }, []);

  const days = lastNDaysUtc(todayUtc, 14);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-stage-enter">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="p-2 border border-white/[0.12] rounded-xl hover:border-white/35 text-zinc-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-mono-tabular font-bold text-lg tracking-wider uppercase text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#28DCFF]" /> Daily Archive
            </h1>
            <p className="text-xs text-zinc-400">Replay any past daily perceptual calibration seed</p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-white/[0.06] border border-white/[0.1] rounded-2xl bg-[#0F131C] overflow-hidden">
        {days.map((item, idx) => {
          const rec = attempts.get(item.day);
          const targetPath = idx === 0 ? '/daily' : `/daily?day=${item.day}`;
          return (
            <button
              key={item.day}
              onClick={() => onNavigate(targetPath)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular font-bold text-xs text-[#28DCFF] w-12">
                  #{item.num}
                </span>
                <div>
                  <div className="font-mono-tabular text-sm text-white">
                    {item.label}
                    {idx === 0 && (
                      <span className="ml-2 text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-[#28DCFF]/15 text-[#28DCFF] rounded-[2px]">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-zinc-500">{item.day}</div>
                </div>
              </div>

              {rec ? (
                <div className="flex items-center gap-3 font-mono-tabular text-xs">
                  <span className="hidden sm:inline tracking-wider">{rec.emoji_grid}</span>
                  <span className="text-white font-bold">{rec.total_score.toFixed(1)}</span>
                  <span className={`px-1.5 py-0.5 border font-bold rounded-[2px] ${rankColor(rec.rank_grade)}`}>
                    {rec.rank_grade}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-zinc-400">
                  Play <Play className="w-3 h-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
