import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Flame, RotateCcw, Trophy } from 'lucide-react';
import { PerceptAngleGame } from '../games/PerceptAngleGame';
import { PerceptCountGame } from '../games/PerceptCountGame';
import { PerceptSplitGame } from '../games/PerceptSplitGame';
import { PerceptTempoGame } from '../games/PerceptTempoGame';
import { PerceptTrackGame } from '../games/PerceptTrackGame';
import { fetchDaily, fetchDailyLeaderboard, submitDaily } from '../lib/api';
import { soundEngine } from '../lib/audio';
import { launchConfetti } from '../lib/fx';
import { buildDailyShareText, rankColor } from '../lib/scoring';
import type { DailyEvaluation, DailyFetchResponse, DailyLeaderboardEntry } from '../types/api';

interface DailyPageProps {
  requestedDay?: string | null;
  todayDaily: DailyFetchResponse | null;
  onRefreshDaily: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const ROUND_LABELS = ['Count', 'Track', 'Angle', 'Tempo', 'Split'];

export function DailyPage({ requestedDay, todayDaily, onRefreshDaily, onNavigate }: DailyPageProps) {
  const [dailyData, setDailyData] = useState<DailyFetchResponse | null>(
    requestedDay ? null : todayDaily
  );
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
  const [evaluation, setEvaluation] = useState<DailyEvaluation | null>(null);
  const [percentile, setPercentile] = useState<number | undefined>(undefined);
  const [leaderboard, setLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [practiceRunId, setPracticeRunId] = useState(0);

  const startedAtRef = useRef<number>(performance.now());

  useEffect(() => {
    setStep(0);
    setAnswers({});
    setError(null);
    setPercentile(undefined);
    startedAtRef.current = performance.now();

    if (requestedDay) {
      setDailyData(null);
      setEvaluation(null);
      void fetchDaily(requestedDay)
        .then((res) => {
          setDailyData(res);
          setEvaluation(res.completed);
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Failed loading archive day'));
    } else {
      setDailyData(todayDaily);
      setEvaluation(todayDaily?.completed ?? null);
    }
  }, [requestedDay, todayDaily]);

  useEffect(() => {
    if (dailyData?.challenge.day_utc) {
      void fetchDailyLeaderboard(dailyData.challenge.day_utc)
        .then(setLeaderboard)
        .catch(() => {});
    }
  }, [dailyData?.challenge.day_utc, evaluation]);

  if (!dailyData) {
    return (
      <div className="max-w-2xl mx-auto surface-card rounded-[4px] p-10 text-center font-mono-tabular text-xs text-zinc-400">
        {error ? error : 'Loading deterministic daily calibration...'}
      </div>
    );
  }

  const ch = dailyData.challenge;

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
      if (resp.evaluation.total_score >= 80) launchConfetti();
      if (requestedDay) {
        const refreshed = await fetchDaily(requestedDay);
        setDailyData(refreshed);
      }
      await onRefreshDaily();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed submitting daily challenge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyShare = async () => {
    if (!evaluation) return;
    const text = buildDailyShareText(evaluation, dailyData.current_streak, percentile);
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
    <div className="max-w-3xl mx-auto space-y-5 animate-stage-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate(requestedDay ? '/archive' : '/')}
            className="p-2 border border-white/[0.12] rounded-xl hover:border-white/35 text-zinc-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="font-mono-tabular font-bold text-sm tracking-[0.2em] text-white uppercase">
              DAILY #{ch.challenge_number}
            </div>
            <div className="font-mono-tabular text-xs text-zinc-500">
              {ch.day_utc} · seed {ch.seed_fingerprint}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-tabular">
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <Flame className="w-3.5 h-3.5" /> {dailyData.current_streak}d streak
          </span>
          <button
            onClick={() => onNavigate('/archive')}
            className="px-2.5 py-1 btn-outline text-[11px] cursor-pointer"
          >
            Archive
          </button>
        </div>
      </div>

      {evaluation ? (
        <div className="space-y-6 animate-pop-in">
          <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono-tabular text-xs uppercase tracking-widest text-[#28DCFF]">
                  Calibration Score
                </div>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-5xl font-mono-tabular font-bold text-white">
                    {evaluation.total_score.toFixed(1)}
                  </span>
                  <span className="text-zinc-500 font-mono-tabular">/ 100</span>
                </div>
                <div className="text-2xl tracking-widest mt-2">{evaluation.emoji_grid}</div>
              </div>

              <div className="flex items-center gap-4">
                {percentile !== undefined && (
                  <div className="text-right font-mono-tabular">
                    <div className="text-[11px] text-zinc-400">Standing</div>
                    <div className="text-lg font-bold text-emerald-300">
                      Top {Math.max(0.1, 100 - percentile).toFixed(1)}%
                    </div>
                  </div>
                )}
                <div
                  className={`w-16 h-16 rounded-[4px] border flex items-center justify-center font-mono-tabular font-bold text-3xl ${rankColor(
                    evaluation.rank_grade
                  )}`}
                >
                  {evaluation.rank_grade}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-5 gap-2.5">
              {evaluation.rounds.map((r, i) => (
                <div
                  key={r.game_id}
                  className="rounded-[3px] bg-[#0C0F14] border border-white/[0.1] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="font-semibold text-zinc-300">{ROUND_LABELS[i]}</span>
                    <span>{r.emoji}</span>
                  </div>
                  <div className="text-2xl font-mono-tabular font-bold text-white">
                    {r.score.toFixed(1)}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-zinc-500">
                    {r.guess_display} vs {r.actual_display}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#28DCFF]">{r.delta_display}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                onClick={handleCopyShare}
                className="px-6 py-2.5 btn-primary text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Share Score'}
              </button>

              {dailyData.completed && (
                <button
                  onClick={replayDailyLocal}
                  className="px-4 py-2.5 btn-outline text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Replay Seed
                </button>
              )}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="font-mono-tabular font-bold text-xs uppercase tracking-widest text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-300" /> #{ch.challenge_number} Leaderboard
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-xs font-mono-tabular text-zinc-500">No entries yet for {ch.day_utc}.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-tabular">
                  <thead>
                    <tr className="text-left text-zinc-500 border-b border-white/[0.08]">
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
                        <td className="py-2 text-zinc-400">{row.rank}</td>
                        <td className="py-2 text-white flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: `hsl(${row.avatar_hue}, 82%, 62%)` }}
                          />
                          {row.display_name}
                        </td>
                        <td className="py-2">{row.emoji_grid}</td>
                        <td className="py-2">
                          <span className={`px-1.5 py-0.5 border rounded-[2px] font-bold ${rankColor(row.rank_grade)}`}>
                            {row.rank_grade}
                          </span>
                        </td>
                        <td className="py-2 text-right font-bold text-[#28DCFF]">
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
          {dailyData.completed && (
            <div className="flex items-center justify-between px-3.5 py-2 border border-amber-400/30 bg-amber-500/10 rounded-[3px] text-xs font-mono-tabular text-amber-200">
              <span>Unranked Replay — Official score ({dailyData.completed.total_score.toFixed(1)}) preserved.</span>
              <button onClick={() => setEvaluation(dailyData.completed)} className="underline font-bold cursor-pointer">
                Scorecard
              </button>
            </div>
          )}

          <div className="grid grid-cols-5 gap-1.5">
            {ROUND_LABELS.map((label, idx) => (
              <div
                key={label}
                className={`py-1.5 px-2 border rounded-[3px] text-center font-mono-tabular text-xs transition ${
                  idx < step
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : idx === step
                    ? 'bg-[#28DCFF]/10 border-[#28DCFF] text-white font-semibold'
                    : 'bg-transparent border-white/[0.1] text-zinc-500'
                }`}
              >
                {idx + 1}. {label}
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-[3px] bg-rose-500/15 border border-rose-500/35 text-xs font-mono-tabular text-rose-300">
              {error}
            </div>
          )}

          {submitting ? (
            <div className="surface-card rounded-[4px] p-12 text-center font-mono-tabular text-xs text-[#28DCFF]">
              Grading calibration rounds...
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
                  dailyFinalStep
                  onDailyAnswer={(splitPct) => {
                    setAnswers((a) => ({ ...a, splitPct }));
                    if (dailyData.completed) {
                      void onRefreshDaily().then(() => setEvaluation(dailyData.completed));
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
