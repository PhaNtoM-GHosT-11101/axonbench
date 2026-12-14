import { useState } from 'react';
import { Activity, BarChart3, CheckCircle2, Users } from 'lucide-react';
import { votePoll } from '../lib/api';
import { ageBracket, formatRawMetric } from '../lib/scoring';
import type { CommunitySnapshot, UserRecord } from '../types/api';

interface CommunityPulseSectionProps {
  community: CommunitySnapshot | null;
  user: UserRecord | null;
  onCommunityUpdated: (next: CommunitySnapshot) => void;
  onNavigate: (path: string) => void;
  onOpenAuth: () => void;
}

export function CommunityPulseSection({
  community,
  user,
  onCommunityUpdated,
  onNavigate,
  onOpenAuth,
}: CommunityPulseSectionProps) {
  const [rightTab, setRightTab] = useState<'ages' | 'feed'>('ages');
  const [votingId, setVotingId] = useState<string | null>(null);

  if (!community) return null;

  const userGroup = ageBracket(user?.age);
  const { poll, age_brackets, recent_runs } = community;

  const handleVote = async (optionId: string) => {
    if (votingId) return;
    setVotingId(optionId);
    try {
      const res = await votePoll(optionId, poll.poll_id);
      onCommunityUpdated(res);
    } catch {
      // ignore transient vote failure
    } finally {
      setVotingId(null);
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Interactive Live Community Poll */}
      <div className="lg:col-span-6 min-w-0 rounded-3xl border-[2.5px] border-[#0E0D0B] bg-[#FFF6E5] text-[#0E0D0B] p-4 sm:p-6 shadow-[6px_6px_0px_#D9FF00] flex flex-col justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0E0D0B] text-[#D9FF00] font-mono-tabular text-[11px] font-extrabold uppercase">
              <BarChart3 className="w-3.5 h-3.5" /> COMMUNITY POLL
            </span>
            <span className="font-mono-tabular text-xs font-bold text-[#0E0D0B]/70">
              {poll.total_votes} votes recorded
            </span>
          </div>
          <h2 className="font-display font-extrabold text-xl text-[#0E0D0B] tracking-tight">
            {poll.question}
          </h2>
        </div>

        <div className="space-y-2.5">
          {poll.options.map((opt) => {
            const selected = poll.user_vote === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={votingId !== null}
                onClick={() => void handleVote(opt.id)}
                className={`relative w-full overflow-hidden rounded-2xl border-2 text-left transition cursor-pointer ${
                  selected
                    ? 'border-[#0E0D0B] bg-[#D9FF00] shadow-[3px_3px_0px_#0E0D0B]'
                    : 'border-[#0E0D0B]/25 bg-white hover:border-[#0E0D0B]'
                }`}
              >
                {/* Live percentage bar */}
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    selected ? 'bg-[#3DFFAE]/55' : 'bg-[#0E0D0B]/[0.06]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, opt.pct))}%` }}
                />

                <div className="relative px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {selected && <CheckCircle2 className="w-4 h-4 text-[#0E0D0B] shrink-0 stroke-[2.5]" />}
                    <span className="font-display font-bold text-xs sm:text-sm truncate text-[#0E0D0B]">
                      {opt.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-tabular text-xs shrink-0">
                    <span className="text-[#0E0D0B]/60">{opt.votes}</span>
                    <span className="font-extrabold text-[#0E0D0B] min-w-[42px] text-right">
                      {opt.pct.toFixed(0)}%
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-mono-tabular text-[#0E0D0B]/70">
          {user?.age ? (
            <span>
              Voting as <strong className="text-[#0E0D0B]">{user.display_name}</strong> ({user.age}y · {userGroup})
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="underline font-extrabold text-[#2E5BFF] cursor-pointer"
            >
              Add your Name &amp; Age to tag your bracket →
            </button>
          )}
          <span className="text-[11px]">Click an option to vote</span>
        </div>
      </div>

      {/* Right: Age Bracket Benchmarks & Live Runs Feed */}
      <div className="lg:col-span-6 min-w-0 rounded-3xl border-[2.5px] border-[#0E0D0B] bg-[#181612] text-[#FFF6E5] p-4 sm:p-6 shadow-[6px_6px_0px_#FF73E6] flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#D9FF00]" />
            <h2 className="font-display font-extrabold text-lg text-[#FFF6E5]">
              Community Data Pool
            </h2>
          </div>

          <div className="flex items-center gap-1 bg-[#0E0D0B] p-1 rounded-xl border border-[#FFF6E5]/15">
            <button
              type="button"
              onClick={() => setRightTab('ages')}
              className={`px-3 py-1 rounded-lg font-mono-tabular text-[11px] font-extrabold cursor-pointer transition ${
                rightTab === 'ages' ? 'bg-[#D9FF00] text-[#0E0D0B]' : 'text-[#FFF6E5]/65 hover:text-white'
              }`}
            >
              BY AGE GROUP
            </button>
            <button
              type="button"
              onClick={() => setRightTab('feed')}
              className={`px-3 py-1 rounded-lg font-mono-tabular text-[11px] font-extrabold cursor-pointer transition ${
                rightTab === 'feed' ? 'bg-[#3DFFAE] text-[#0E0D0B]' : 'text-[#FFF6E5]/65 hover:text-white'
              }`}
            >
              LIVE RUNS
            </button>
          </div>
        </div>

        {rightTab === 'ages' ? (
          <div className="space-y-2.5 flex-1">
            {age_brackets.map((b) => {
              const isMine = userGroup === b.bracket;
              return (
                <div
                  key={b.bracket}
                  className={`px-3 sm:px-4 py-2.5 rounded-2xl border-2 flex items-center justify-between gap-2 font-mono-tabular text-[11px] sm:text-xs ${
                    isMine
                      ? 'bg-[#2E5BFF]/25 border-[#D9FF00] text-[#FFF6E5]'
                      : 'bg-[#0E0D0B] border-[#FFF6E5]/10 text-[#FFF6E5]/85'
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-md font-extrabold shrink-0 ${
                        isMine ? 'bg-[#D9FF00] text-[#0E0D0B]' : 'bg-[#25221C] text-[#FFF6E5]'
                      }`}
                    >
                      {b.bracket}
                    </span>
                    <span className="text-[#FFF6E5]/65 truncate">{b.players}p</span>
                    {isMine && (
                      <span className="text-[10px] font-extrabold text-[#D9FF00] uppercase shrink-0">YOU</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-[9px] sm:text-[10px] text-[#FFF6E5]/50">REFLEX</div>
                      <div className="font-bold text-[#3DFFAE]">
                        {b.avg_reaction_ms ? `${Math.round(b.avg_reaction_ms)}ms` : '—'}
                      </div>
                    </div>
                    <div className="text-right min-w-[48px] sm:min-w-[62px]">
                      <div className="text-[9px] sm:text-[10px] text-[#FFF6E5]/50">AVG</div>
                      <div className="font-extrabold text-[#D9FF00]">
                        {b.avg_score > 0 ? b.avg_score.toFixed(1) : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 flex-1 max-h-[280px] overflow-y-auto pr-1">
            {recent_runs.slice(0, 7).map((item) => (
              <button
                key={item.run_id}
                type="button"
                onClick={() => onNavigate(`/play/${item.game_id}`)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#0E0D0B] hover:bg-[#24201A] border border-[#FFF6E5]/10 flex items-center justify-between gap-3 text-left font-mono-tabular text-xs cursor-pointer transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: `hsl(${item.avatar_hue}, 85%, 62%)` }}
                  />
                  <span className="font-bold text-[#FFF6E5] truncate">{item.player}</span>
                  {item.age && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#25221C] text-[#FFF6E5]/70 shrink-0">
                      {item.age}y
                    </span>
                  )}
                  <span className="text-[#FFF6E5]/55 truncate">· {item.game_name}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-extrabold text-[#D9FF00]">
                    {formatRawMetric(item.raw_value, item.unit)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#3DFFAE]/15 text-[#3DFFAE] text-[10px] font-bold">
                    Top {Math.max(0.1, 100 - item.percentile).toFixed(0)}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#FFF6E5]/55 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#3DFFAE]" /> Updates live after every run
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/leaderboard')}
            className="text-[#D9FF00] font-bold hover:underline cursor-pointer"
          >
            Full Standings →
          </button>
        </div>
      </div>
    </section>
  );
}
