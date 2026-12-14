import { Activity } from 'lucide-react';
import type { PulseEvent } from '../types/api';

interface PulseTickerProps {
  events: PulseEvent[];
  activeUsers: number;
  totalRuns: number;
}

export function PulseTicker({ events, activeUsers, totalRuns }: PulseTickerProps) {
  return (
    <div className="border-b border-white/[0.06] bg-[#090D16]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono-tabular">{activeUsers}</span> online
          </span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-400 font-mono-tabular hidden sm:inline">
            {totalRuns.toLocaleString()} runs calibrated
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-hidden min-w-0 flex-1 justify-end">
          <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          {events.length === 0 ? (
            <span className="text-slate-500 truncate">
              Live neural telemetry stream active — complete any test to broadcast your score
            </span>
          ) : (
            <div className="flex items-center gap-3 overflow-hidden">
              {events.slice(0, 3).map((ev, i) => (
                <div
                  key={`${ev.timestamp_ms}-${i}`}
                  className={`flex items-center gap-1.5 truncate px-2 py-0.5 rounded-full border ${
                    i === 0
                      ? 'border-cyan-500/30 bg-cyan-500/10 text-slate-200'
                      : 'border-white/[0.06] bg-white/[0.02] text-slate-400 hidden md:flex'
                  }`}
                >
                  <span className="font-semibold text-cyan-300 truncate max-w-[90px]">{ev.player}</span>
                  <span className="text-slate-500">{ev.game_name}</span>
                  <span className="font-mono-tabular text-emerald-300">{ev.headline}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
