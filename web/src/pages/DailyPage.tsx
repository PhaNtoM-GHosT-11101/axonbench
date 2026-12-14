import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Copy, Flame, RotateCcw, Trophy } from 'lucide-react';
import { PerceptAngleGame } from '../games/PerceptAngleGame';
import { PerceptCountGame } from '../games/PerceptCountGame';
import { PerceptSplitGame } from '../games/PerceptSplitGame';
import { PerceptTempoGame } from '../games/PerceptTempoGame';
import { PerceptTrackGame } from '../games/PerceptTrackGame';
import { fetchDailyLeaderboard, submitDaily } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { buildDailyShareText, rankColor } from '../lib/scoring';
import type {
  DailyEvaluation,
  DailyFetchResponse,
  DailyLeaderboardEntry,
} from '../types/api';

interface DailyPageProps {
  daily: DailyFetchResponse | null;
  onRefreshDaily: () => Promise<void>;
}

const ROUND_LABELS = ['Count', 'Track', 'Angle', 'Tempo', 'Split'];

export function DailyPage({ daily, onRefreshDaily }: DailyPageProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<{
    count?: number;
    trackY?: number;
    angleDeg?: number;
    tempoIntervals?: number[];
    splitPct?: number;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<DailyEvaluation | null>(daily?.completed ?? null);
  const [percentile, setPercentile] = useState<number | undefined>(undefined);
  const [leaderboard, setLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [practiceRunId, setPracticeRunId] = useState(0);

  const startedAtRef = useRef<number>(performance.now());

  useEffect(() => {
    if (daily?.completed) {
      setEvaluation(daily.completed);
    }
  }, [daily?.completed]);

  useEffect(() => {
    if (daily?.challenge.day_utc) {
      void fetchDailyLeaderboard(daily.challenge.day_utc)
        .then(setLeaderboard)
        .catch(() => {});
    }
  }, [daily?.challenge.day_utc, evaluation]);

  if (!daily) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-slate-400">
        Loading today&apos;s deterministic calibration seed...
      </div>
    );
  }

  const ch = daily.challenge;

  const finalizeDaily = async (splitGuess: number) => {
    setSubmitting(true);
    setError(null);
    const durationMs = Math.max(3000, Math.round(performance.now() - startedAtRef.current));
    try {
      const resp = await submitDaily({
        day_utc: ch.day_utc,
        count_guess: answers.count ?? 35,
        track_guess_y: answers.trackY ?? 0.5,
        angle_guess_deg: answers.angleDeg ?? 90,
        tempo_tap_intervals_ms: answers.tempoIntervals ?? [500, 500, 500, 500],
        split_guess_pct: splitGuess,
        duration_ms: durationMs,
      });
      setEvaluation(resp.evaluation);
      setPercentile(resp.daily_percentile);
      soundEngine.fanfare(resp.evaluation.total_score >= 84);
      await onRefreshDaily();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed submitting daily challenge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyShare = async () => {
    if (!evaluation) return;
    const text = buildDailyShareText(evaluation, daily.current_streak, percentile);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      soundEngine.tick(880);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const replayDailyLocal = () => {
    startedAtRef.current = performance.now();
    setAnswers({});
    setStep(0);
    setEvaluation(null);
    setPracticeRunId((n) => n + 1);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-300">
            <Calendar className="w-4 h-4" /> Daily Calibration #{ch.challenge_number} • {ch.day_utc}
          </div>
          <h1 className="font-display font-bold text-2xl text-white mt-1">
            5-Round Global Perceptual Gauntlet
          </h1>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center gap-1.5 font-semibold">
            <Flame className="w-4 h-4" />
            Streak: <span className="font-mono-tabular">{daily.current_streak}d</span>
          </div>
          <div className="text-slate-400 font-mono-tabular">
            Seed <span className="text-slate-200">{ch.seed_fingerprint}</span>
          </div>
        </div>
      </div>

      {evaluation ? (
        <div className="space-y-6 animate-pop-in">
          <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-widest text-cyan-400 font-semibold">
                  Calibration Complete
                </div>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-5xl font-display font-extrabold font-mono-tabular text-white">
                    {evaluation.total_score.toFixed(1)}
                  </span>
                  <span className="text-slate-400">/ 100</span>
                </div>
                <div className="text-2xl tracking-widest mt-2">{evaluation.emoji_grid}</div>
              </div>

              <div className="flex items-center gap-4">
                {percentile !== undefined && (
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Daily Standing</div>
                    <div className="text-lg font-bold font-mono-tabular text-emerald-300">
                      Top {Math.max(0.1, 100 - percentile).toFixed(1)}%
                    </div>
                  </div>
                )}
                <div
                  className={`w-16 h-16 rounded-2xl border flex items-center justify-center font-display font-extrabold text-3xl ${rankColor(
                    evaluation.rank_grade
                  )}`}
                >
                  {evaluation.rank_grade}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-5 gap-3">
              {evaluation.rounds.map((r) => (
                <div
                  key={r.game_id}
                  className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300 truncate">{r.name}</span>
                    <span>{r.emoji}</span>
                  </div>
                  <div className="text-2xl font-display font-bold font-mono-tabular text-white">
                    {r.score.toFixed(1)}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-400">
                    {r.guess_display} vs {r.actual_display}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-cyan-300">{r.delta_display}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                onClick={handleCopyShare}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Share Card!' : 'Share Emoji Scorecard'}
              </button>

              {daily.completed && (
                <button
                  onClick={replayDailyLocal}
                  className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-slate-300 flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Practice Today&apos;s Seed (Unranked)
                </button>
              )}
            </div>
          </div>

          {/* Daily Leaderboard */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-300" /> Today&apos;s Global Top Calibrations
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-slate-400">No entries recorded yet for today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-white/[0.08]">
                      <th className="pb-2">#</th>
                      <th className="pb-2">Player</th>
                      <th className="pb-2">Grid</th>
                      <th className="pb-2">Rank</th>
                      <th className="pb-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {leaderboard.map((row) => (
                      <tr key={`${row.rank}-${row.display_name}`}>
                        <td className="py-2.5 font-mono-tabular text-slate-400">{row.rank}</td>
                        <td className="py-2.5 font-medium text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: `hsl(${row.avatar_hue}, 82%, 62%)` }}
                          />
                          {row.display_name}
                        </td>
                        <td className="py-2.5">{row.emoji_grid}</td>
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded border text-xs font-bold ${rankColor(row.rank_grade)}`}>
                            {row.rank_grade}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular font-bold text-cyan-300">
                          {row.total_score.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {daily.completed && (
            <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200">
              <span>Unranked Practice Replay — your official score today ({daily.completed.total_score.toFixed(1)}) is preserved.</span>
              <button
                onClick={() => setEvaluation(daily.completed)}
                className="font-bold underline cursor-pointer"
              >
                Back to Scorecard
              </button>
            </div>
          )}
          {/* Step Progress Bar */}
          <div className="grid grid-cols-5 gap-2">
            {ROUND_LABELS.map((label, idx) => (
              <div
                key={label}
                className={`rounded-xl px-3 py-2 border text-center text-xs font-semibold transition ${
                  idx < step
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : idx === step
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-500'
                }`}
              >
                {idx + 1}. {label}
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-sm text-rose-300">
              {error}
            </div>
          )}

          {submitting ? (
            <div className="glass-panel rounded-2xl p-12 text-center text-cyan-300 font-semibold">
              Computing authoritative psychophysical scores...
            </div>
          ) : (
            <div key={practiceRunId}>
              {step === 0 && (
                <PerceptCountGame
                  dailySpec={ch.count}
                  onDailyAnswer={(count) => {
                    startedAtRef.current = startedAtRef.current || performance.now();
                    setAnswers((a) => ({ ...a, count }));
                    setStep(1);
                  }}
                />
              )}
              {step === 1 && (
                <PerceptTrackGame
                  dailySpec={ch.track}
                  onDailyAnswer={(trackY) => {
                    setAnswers((a) => ({ ...a, trackY }));
                    setStep(2);
                  }}
                />
              )}
              {step === 2 && (
                <PerceptAngleGame
                  dailySpec={ch.angle}
                  onDailyAnswer={(angleDeg) => {
                    setAnswers((a) => ({ ...a, angleDeg }));
                    setStep(3);
                  }}
                />
              )}
              {step === 3 && (
                <PerceptTempoGame
                  dailySpec={ch.tempo}
                  onDailyAnswer={(tempoIntervals) => {
                    setAnswers((a) => ({ ...a, tempoIntervals }));
                    setStep(4);
                  }}
                />
              )}
              {step === 4 && (
                <PerceptSplitGame
                  dailySpec={ch.split}
                  onDailyAnswer={(splitPct) => {
                    setAnswers((a) => ({ ...a, splitPct }));
                    if (daily.completed) {
                      // Local unranked replay: jump back to scorecard refresh
                      void onRefreshDaily().then(() => setEvaluation(daily.completed));
                    } else {
                      void finalizeDaily(splitPct);
                    }
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
