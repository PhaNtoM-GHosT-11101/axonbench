import { useEffect, useState } from 'react';
import { Flame, ShieldCheck, Trophy, User } from 'lucide-react';
import { RadarChart } from '../components/RadarChart';
import { fetchProfile } from '../lib/api';
import { formatRawMetric, rankColor } from '../lib/scoring';
import type { GameCatalogItem, ProfileResponse } from '../types/api';

interface ProfilePageProps {
  games: GameCatalogItem[];
  onNavigate: (path: string) => void;
  onOpenAuth: () => void;
  refreshTick: number;
}

export function ProfilePage({ games, onNavigate, onOpenAuth, refreshTick }: ProfilePageProps) {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void fetchProfile()
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [refreshTick]);

  if (loading) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center text-slate-400">
        Loading neural telemetry profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center space-y-3">
        <p className="text-slate-300">Play any discipline first to generate your Neuro Profile.</p>
        <button
          onClick={() => onNavigate('/')}
          className="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
        >
          Go to Arena
        </button>
      </div>
    );
  }

  const bestMap = new Map(profile.best_scores.map((b) => [b.game_id, b]));
  const gameLookup = new Map(games.map((g) => [g.id, g]));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center border border-white/15"
              style={{ backgroundColor: `hsla(${profile.user.avatar_hue}, 70%, 50%, 0.2)` }}
            >
              <User className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-2xl text-white">
                {profile.user.display_name}
              </h1>
              <div className="text-xs text-slate-400 font-mono-tabular">
                {profile.user.username ? `@${profile.user.username}` : 'Ephemeral Guest Session'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-slate-400">Neuro-Index</div>
              <div className="text-2xl font-display font-bold font-mono-tabular text-cyan-300">
                {profile.neuro_profile.neuro_index}
              </div>
              <div className="text-xs text-emerald-300 font-semibold">{profile.neuro_profile.tier}</div>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-slate-400">Daily Streak</div>
              <div className="text-2xl font-display font-bold font-mono-tabular text-amber-300 flex items-center gap-1.5">
                <Flame className="w-5 h-5" /> {profile.current_streak}d
              </div>
              <div className="text-xs text-slate-400">Best {profile.longest_streak}d</div>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-slate-400">Calibrated</div>
              <div className="text-2xl font-display font-bold font-mono-tabular text-white">
                {profile.neuro_profile.disciplines_completed}/13
              </div>
              <div className="text-xs text-slate-400">{profile.total_daily_completed} dailies</div>
            </div>
          </div>

          {profile.user.is_guest && (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 hover:bg-amber-400/30 text-xs font-bold cursor-pointer transition"
            >
              <ShieldCheck className="w-4 h-4" /> Claim Permanent Handle to Save Forever
            </button>
          )}
        </div>

        <div className="lg:col-span-5">
          <RadarChart pillars={profile.neuro_profile.pillars} size={270} />
        </div>
      </div>

      {/* Personal Bests Grid */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-300" /> Discipline Personal Bests
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {games.map((g) => {
            const pb = bestMap.get(g.id);
            return (
              <button
                key={g.id}
                onClick={() => onNavigate(`/play/${g.slug}`)}
                className="text-left rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] p-3.5 flex items-center justify-between transition cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sm text-white">{g.name}</div>
                  <div className="text-xs text-slate-400 font-mono-tabular">
                    {pb ? `${pb.run_count} runs` : 'Unplayed'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-tabular font-bold text-sm text-cyan-300">
                    {pb ? formatRawMetric(pb.best_raw_value, g.unit) : '—'}
                  </div>
                  {pb && (
                    <div className="text-[11px] font-mono-tabular text-emerald-300">
                      {pb.best_normalized_score.toFixed(1)} pts
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Runs */}
      {profile.recent_runs.length > 0 && (
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-white">Recent Telemetry Runs</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-white/[0.08]">
                  <th className="pb-2">Discipline</th>
                  <th className="pb-2">Mode</th>
                  <th className="pb-2 text-right">Raw Metric</th>
                  <th className="pb-2 text-right">Score</th>
                  <th className="pb-2 text-right">Percentile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {profile.recent_runs.map((run) => {
                  const g = gameLookup.get(run.game_id);
                  return (
                    <tr key={run.id}>
                      <td className="py-2.5 font-medium text-white">{g?.name ?? run.game_id}</td>
                      <td className="py-2.5 text-xs uppercase text-slate-400">{run.mode}</td>
                      <td className="py-2.5 text-right font-mono-tabular text-slate-200">
                        {g ? formatRawMetric(run.raw_value, g.unit) : run.raw_value}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular font-bold text-cyan-300">
                        {run.normalized_score.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular">
                        <span className={`px-2 py-0.5 rounded border text-xs ${rankColor(run.normalized_score >= 92 ? 'S' : run.normalized_score >= 84 ? 'A' : 'B')}`}>
                          {run.percentile.toFixed(1)}th
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
