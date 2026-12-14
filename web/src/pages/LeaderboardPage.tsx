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
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="surface-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-amber-300" /> Global Rankings
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Verified top players ranked by Neuro-Index or discipline personal bests.
          </p>
        </div>

        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
        >
          <option value="overall">Overall Neuro-Index (Composite)</option>
          {games.map((g) => (
            <option key={g.id} value={g.slug}>
              {displayTitle(g)} ({g.unit})
            </option>
          ))}
        </select>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        {loading ? (
          <div className="py-12 text-center text-zinc-400 text-sm">Loading standings...</div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center text-zinc-400 text-sm">
            No ranked runs recorded in this discipline yet. Complete a run to claim #1!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-zinc-400 border-b border-white/[0.08]">
                  <th className="pb-3">Rank</th>
                  <th className="pb-3">Player</th>
                  <th className="pb-3">Grade / Tier</th>
                  <th className="pb-3 text-right">
                    {selected === 'overall' ? 'Disciplines' : 'Best Metric'}
                  </th>
                  <th className="pb-3 text-right">Runs</th>
                  <th className="pb-3 text-right">
                    {selected === 'overall' ? 'Neuro-Index' : 'Score'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr key={`${r.rank}-${r.display_name}`} className="hover:bg-white/[0.02]">
                    <td className="py-3 font-mono-tabular font-bold text-zinc-300">#{r.rank}</td>
                    <td className="py-3 font-medium text-white">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: `hsl(${r.avatar_hue}, 82%, 62%)` }}
                        />
                        <span>{r.display_name}</span>
                        {r.username && (
                          <span className="text-xs text-zinc-500 font-mono-tabular">@{r.username}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded border text-xs font-bold ${
                          selected === 'overall'
                            ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
                            : rankColor(r.tier)
                        }`}
                      >
                        {r.tier}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono-tabular text-zinc-300">
                      {selected === 'overall'
                        ? `${Math.round(r.raw_value)} / 13`
                        : activeGame
                        ? formatRawMetric(r.raw_value, activeGame.unit)
                        : r.raw_value}
                    </td>
                    <td className="py-3 text-right font-mono-tabular text-zinc-400">{r.runs}</td>
                    <td className="py-3 text-right font-mono-tabular font-bold text-cyan-300 text-base">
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
