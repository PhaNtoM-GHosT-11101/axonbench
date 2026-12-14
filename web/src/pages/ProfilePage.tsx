import { useEffect, useState } from 'react';
import { Award, Flame, ShieldCheck, Trophy, User } from 'lucide-react';
import { RadarChart } from '../components/RadarChart';
import { displayTitle } from '../games/registry';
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
      <div className="max-w-4xl mx-auto surface-card rounded-2xl p-12 text-center font-mono-tabular text-xs text-zinc-400">
        Loading neural telemetry profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto surface-card rounded-2xl p-12 text-center space-y-4">
        <p className="text-sm text-zinc-300">Complete any benchmark to initialize your profile.</p>
        <button onClick={() => onNavigate('/')} className="px-5 py-2.5 btn-primary text-xs cursor-pointer">
          Back Home
        </button>
      </div>
    );
  }

  const bestMap = new Map(profile.best_scores.map((b) => [b.game_id, b]));
  const gameLookup = new Map(games.map((g) => [g.id, g]));

  const reflexPb = bestMap.get('reaction_time')?.best_raw_value;
  const typingPb = bestMap.get('typing_speed')?.best_raw_value;
  const chimpPb = bestMap.get('chimp_test')?.best_raw_value;
  const badges = [
    {
      title: 'Sub-185ms Reflex',
      unlocked: reflexPb !== undefined && reflexPb <= 185,
      hint: 'Average < 185ms in Reaction Time',
    },
    {
      title: '90+ WPM Flow',
      unlocked: typingPb !== undefined && typingPb >= 90,
      hint: 'Hit 90+ net WPM in Typing Speed',
    },
    {
      title: 'Primate Savant',
      unlocked: chimpPb !== undefined && chimpPb >= 11,
      hint: 'Reach 11+ numbers in Chimp Test',
    },
    {
      title: 'Daily S-Rank',
      unlocked: profile.recent_daily.some((d) => d.total_score >= 92),
      hint: 'Score 92+ in Daily Calibration',
    },
    {
      title: '3-Day Streak',
      unlocked: profile.longest_streak >= 3,
      hint: 'Complete 3 consecutive UTC Dailies',
    },
    {
      title: 'Full Spectrum',
      unlocked: profile.neuro_profile.disciplines_completed >= 13,
      hint: 'Record runs in all 13 disciplines',
    },
  ];

  // Sparkline across recent runs normalized scores (chronological)
  const sparkScores = [...profile.recent_runs].reverse().map((r) => r.normalized_score);

  return (
    <div className="max-w-5xl mx-auto space-y-5 animate-stage-enter">
      <div className="surface-card rounded-2xl p-6 grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center border border-white/15"
              style={{ backgroundColor: `hsla(${profile.user.avatar_hue}, 70%, 50%, 0.18)` }}
            >
              <User className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-xl text-white">
                {profile.user.display_name}
              </h1>
              <div className="text-xs text-zinc-500 font-mono-tabular">
                {profile.user.username ? `@${profile.user.username}` : 'Guest Session'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 font-mono-tabular">
            <div className="rounded-xl bg-[#090C13] border border-white/[0.08] p-3">
              <div className="text-[10px] uppercase text-zinc-500">Neuro-Index</div>
              <div className="text-2xl font-bold text-[#28DCFF]">
                {profile.neuro_profile.neuro_index}
              </div>
              <div className="text-xs text-emerald-300">{profile.neuro_profile.tier}</div>
            </div>

            <div className="rounded-xl bg-[#090C13] border border-white/[0.08] p-3">
              <div className="text-[10px] uppercase text-zinc-500">Daily Streak</div>
              <div className="text-2xl font-bold text-amber-300 flex items-center gap-1">
                <Flame className="w-4 h-4" /> {profile.current_streak}d
              </div>
              <div className="text-xs text-zinc-500">Best {profile.longest_streak}d</div>
            </div>

            <div className="rounded-xl bg-[#090C13] border border-white/[0.08] p-3">
              <div className="text-[10px] uppercase text-zinc-500">Completed</div>
              <div className="text-2xl font-bold text-white">
                {profile.neuro_profile.disciplines_completed}/13
              </div>
              <div className="text-xs text-zinc-500">{profile.total_daily_completed} dailies</div>
            </div>
          </div>

          {sparkScores.length >= 2 && (
            <div className="rounded-xl bg-[#090C13] border border-white/[0.07] p-3 flex items-center justify-between gap-4">
              <span className="text-[11px] font-mono-tabular text-zinc-400">
                Recent Score Trend ({sparkScores.length} runs)
              </span>
              <svg width="160" height="28" className="overflow-visible">
                <polyline
                  fill="none"
                  stroke="#28DCFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparkScores
                    .map((v, i) => {
                      const x = (i / Math.max(sparkScores.length - 1, 1)) * 160;
                      const y = 26 - (Math.max(0, Math.min(100, v)) / 100) * 24;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </svg>
            </div>
          )}

          {profile.user.is_guest && (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-4 py-2 btn-outline text-xs border-amber-400/40 text-amber-200 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Save Account Handle
            </button>
          )}
        </div>

        <div className="lg:col-span-5">
          <RadarChart pillars={profile.neuro_profile.pillars} size={250} />
        </div>
      </div>

      {/* Achievement Milestones */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-sm text-white flex items-center gap-2">
          <Award className="w-4 h-4 text-[#28DCFF]" /> Calibration Milestones
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {badges.map((b) => (
            <div
              key={b.title}
              className={`rounded-xl p-3 border transition ${
                b.unlocked
                  ? 'bg-[#28DCFF]/10 border-[#28DCFF]/40 text-white'
                  : 'bg-[#090C13] border-white/[0.06] text-zinc-500'
              }`}
            >
              <div className="font-semibold text-xs flex items-center justify-between">
                <span>{b.title}</span>
                <span className="text-[10px] font-mono-tabular uppercase">
                  {b.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <div className="text-[11px] opacity-75 mt-0.5">{b.hint}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-sm text-white flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-300" /> Personal Bests
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {games.map((g) => {
            const pb = bestMap.get(g.id);
            return (
              <button
                key={g.id}
                onClick={() => onNavigate(`/play/${g.slug}`)}
                className="text-left rounded-xl bg-[#090C13] hover:border-white/30 border border-white/[0.08] p-3 flex items-center justify-between transition cursor-pointer font-mono-tabular"
              >
                <div>
                  <div className="font-semibold text-xs text-white">{displayTitle(g)}</div>
                  <div className="text-[11px] text-zinc-500">{pb ? `${pb.run_count} runs` : 'Unplayed'}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-xs text-[#28DCFF]">
                    {pb ? formatRawMetric(pb.best_raw_value, g.unit) : '—'}
                  </div>
                  {pb && <div className="text-[10px] text-emerald-300">{pb.best_normalized_score.toFixed(1)} pts</div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {profile.recent_runs.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display font-bold text-sm text-white">Recent Telemetry</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-tabular">
              <thead>
                <tr className="text-left text-zinc-500 border-b border-white/[0.08]">
                  <th className="pb-2">Discipline</th>
                  <th className="pb-2">Mode</th>
                  <th className="pb-2 text-right">Metric</th>
                  <th className="pb-2 text-right">Score</th>
                  <th className="pb-2 text-right">Percentile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {profile.recent_runs.map((run) => {
                  const g = gameLookup.get(run.game_id);
                  return (
                    <tr key={run.id}>
                      <td className="py-2 text-white">{displayTitle(run.game_id)}</td>
                      <td className="py-2 uppercase text-zinc-500">{run.mode}</td>
                      <td className="py-2 text-right text-zinc-300">
                        {g ? formatRawMetric(run.raw_value, g.unit) : run.raw_value}
                      </td>
                      <td className="py-2 text-right font-bold text-[#28DCFF]">
                        {run.normalized_score.toFixed(1)}
                      </td>
                      <td className="py-2 text-right">
                        <span className={`px-1.5 py-0.5 rounded-md border ${rankColor(run.normalized_score >= 92 ? 'S' : run.normalized_score >= 84 ? 'A' : 'B')}`}>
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
