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
      <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FFF6E5] text-[#0E0D0B] border-[2.5px] border-[#0E0D0B] shadow-[5px_5px_0px_#FF73E6]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/')}
            className="w-10 h-10 bg-white border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] rounded-xl hover:bg-[#D9FF00] flex items-center justify-center text-[#0E0D0B] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>
          <div>
            <h1 className="font-display font-extrabold text-xl text-[#0E0D0B] flex items-center gap-2">
              <Calendar className="w-5 h-5 stroke-[2.5]" /> Daily Archive
            </h1>
            <p className="text-xs font-medium text-[#0E0D0B]/70">
              Replay any past deterministic perceptual seed
            </p>
          </div>
        </div>
      </div>

      <div className="divide-y-2 divide-[#0E0D0B] border-[2.5px] border-[#0E0D0B] rounded-3xl bg-[#181612] shadow-[6px_6px_0px_#D9FF00] overflow-hidden">
        {days.map((item, idx) => {
          const rec = attempts.get(item.day);
          const targetPath = idx === 0 ? '/daily' : `/daily?day=${item.day}`;
          return (
            <button
              key={item.day}
              onClick={() => onNavigate(targetPath)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#24201A] transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="font-mono-tabular font-extrabold text-xs px-2.5 py-1 rounded-lg bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B]">
                  #{item.num}
                </span>
                <div>
                  <div className="font-display font-bold text-sm text-[#FFF6E5] flex items-center gap-2">
                    <span>{item.label}</span>
                    {idx === 0 && (
                      <span className="text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider px-2 py-0.5 bg-[#FF73E6] text-[#0E0D0B] border border-[#0E0D0B] rounded-md">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#FFF6E5]/55">{item.day}</div>
                </div>
              </div>

              {rec ? (
                <div className="flex items-center gap-3 font-mono-tabular text-xs">
                  <span className="hidden sm:inline tracking-wider">{rec.emoji_grid}</span>
                  <span className="text-[#D9FF00] font-extrabold">{rec.total_score.toFixed(1)}</span>
                  <span className={`px-2 py-0.5 border-2 font-extrabold rounded-md ${rankColor(rec.rank_grade)}`}>
                    {rec.rank_grade}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-[#3DFFAE]" />
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF6E5] text-[#0E0D0B] border-2 border-[#0E0D0B] text-xs font-display font-extrabold">
                  Play <Play className="w-3 h-3 fill-[#0E0D0B]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
