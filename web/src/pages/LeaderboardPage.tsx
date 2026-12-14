import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { displayTitle } from '../games/registry';
import { fetchLeaderboard } from '../lib/api';
import { formatRawMetric, rankColor } from '../lib/scoring';
import type { GameCatalogItem, GlobalLeaderboardEntry } from '../types/api';

interface LeaderboardPageProps {
  games: GameCatalogItem[];
}

export function LeaderboardPage({ games }: LeaderboardPageProps) {
  const [selected, setSelected] = useState<string>('overall');
  const [rows, setRows] = useState<GlobalLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void fetchLeaderboard(selected)
      .then(setRows)
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [selected]);

  const activeGame = games.find((g) => g.slug === selected);

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-stage-enter">
      <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-mono-tabular font-bold text-base uppercase tracking-widest text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-300" /> Global Rankings
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Verified top players across Neuro-Index and individual benchmarks.
          </p>
        </div>

        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="px-3.5 py-2 rounded-[3px] bg-[#0C0F14] border border-white/[0.16] text-xs font-mono-tabular text-white focus:outline-none focus:border-[#28DCFF] cursor-pointer"
        >
          <option value="overall">Overall Neuro-Index</option>
          {games.map((g) => (
            <option key={g.id} value={g.slug}>
              {displayTitle(g)} ({g.unit})
            </option>
          ))}
        </select>
      </div>

      <div className="surface-card rounded-2xl p-5">
        {loading ? (
          <div className="py-12 text-center font-mono-tabular text-xs text-zinc-400">Loading standings...</div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center font-mono-tabular text-xs text-zinc-500">
            No ranked runs recorded yet. Play a test to claim #1.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-tabular">
              <thead>
                <tr className="text-left uppercase tracking-wider text-zinc-500 border-b border-white/[0.08]">
                  <th className="pb-2.5">#</th>
                  <th className="pb-2.5">Player</th>
                  <th className="pb-2.5">Tier</th>
                  <th className="pb-2.5 text-right">{selected === 'overall' ? 'Tests' : 'Best'}</th>
                  <th className="pb-2.5 text-right">Runs</th>
                  <th className="pb-2.5 text-right">{selected === 'overall' ? 'Index' : 'Score'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr key={`${r.rank}-${r.display_name}`} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 font-bold text-zinc-400">{r.rank}</td>
                    <td className="py-2.5 text-white">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: `hsl(${r.avatar_hue}, 82%, 62%)` }}
                        />
                        <span>{r.display_name}</span>
                        {r.username && <span className="text-zinc-500">@{r.username}</span>}
                      </div>
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-[2px] border font-bold ${
                          selected === 'overall'
                            ? 'border-[#28DCFF]/40 bg-[#28DCFF]/10 text-[#28DCFF]'
                            : rankColor(r.tier)
                        }`}
                      >
                        {r.tier}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-zinc-300">
                      {selected === 'overall'
                        ? `${Math.round(r.raw_value)}/13`
                        : activeGame
                        ? formatRawMetric(r.raw_value, activeGame.unit)
                        : r.raw_value}
                    </td>
                    <td className="py-2.5 text-right text-zinc-500">{r.runs}</td>
                    <td className="py-2.5 text-right font-bold text-[#28DCFF]">
                      {selected === 'overall' ? Math.round(r.score) : r.score.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
