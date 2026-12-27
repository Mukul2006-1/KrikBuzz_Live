import { Sparkles } from 'lucide-react';
import type { BallRecord, InningsSummary } from '../types';

interface BallFeedProps {
  balls: BallRecord[];
  inningsSummaries: InningsSummary[];
}

function badgeStyle(ball: BallRecord): { bg: string; label: string } {
  if (ball.isWicket) return { bg: 'bg-red-600 text-white', label: 'W' };
  if (ball.runsBatter === 6) return { bg: 'bg-[#457A4C] text-[#DCEFC4]', label: '6' };
  if (ball.runsBatter === 4) return { bg: 'bg-[#64B37C] text-white', label: '4' };
  if (ball.extraType === 'wide')
    return { bg: 'bg-[#93D486]/60 text-[#16301B] border border-[#64B37C]', label: 'Wd' };
  if (ball.extraType === 'no-ball')
    return { bg: 'bg-[#93D486]/60 text-[#16301B] border border-[#64B37C]', label: 'Nb' };
  return {
    bg: 'bg-[#DCEFC4] text-[#16301B] border border-[#93D486]',
    label: String(ball.totalRuns),
  };
}

export function BallFeed({ balls, inningsSummaries }: BallFeedProps) {
  const reversed = [...balls].sort((a, b) => b.seq - a.seq);

  // Precompute over run totals so over dividers show summary context
  const overTotals = new Map<string, number>();
  for (const b of balls) {
    const key = `${b.innings}-${b.over}`;
    overTotals.set(key, (overTotals.get(key) || 0) + b.totalRuns);
  }

  return (
    <section aria-label="Ball-by-ball commentary" className="space-y-3">
      {/* G2 Innings Summary Cards */}
      {inningsSummaries.map((sum) => (
        <div
          key={sum.innings}
          className="rounded-xl border border-[#64B37C] bg-[#93D486]/35 p-3.5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#457A4C]">
            <Sparkles className="h-3.5 w-3.5" />
            Innings {sum.innings} Summary · {sum.battingTeam} ({sum.runs}/{sum.wickets} in {sum.overs})
          </div>
          <ul className="mt-2 space-y-1 text-xs sm:text-sm text-[#16301B] list-disc list-inside">
            {sum.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      ))}

      {reversed.length === 0 ? (
        <div className="rounded-xl border border-[#93D486] bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-[#457A4C]">
            Waiting for live deliveries from the pitch…
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {reversed.map((ball, idx) => {
            const badge = badgeStyle(ball);
            const prev = reversed[idx - 1];
            const showOverDivider =
              prev && (prev.over !== ball.over || prev.innings !== ball.innings);
            const overRuns = overTotals.get(`${ball.innings}-${ball.over}`) ?? 0;

            return (
              <li key={ball.seq} className="space-y-2">
                {showOverDivider && (
                  <div className="flex items-center gap-2 py-1">
                    <div className="h-px flex-1 bg-[#64B37C]/60" />
                    <span className="rounded-full bg-[#457A4C] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DCEFC4] tabular-nums">
                      {prev.innings !== ball.innings
                        ? `End of Innings ${ball.innings}`
                        : `End of Over ${ball.over + 1} · ${overRuns} run${overRuns === 1 ? '' : 's'}`}
                    </span>
                    <div className="h-px flex-1 bg-[#64B37C]/60" />
                  </div>
                )}
                <article
                  className={`flex gap-3 rounded-xl border p-3 shadow-sm transition ${
                    ball.isWicket
                      ? 'border-red-300 bg-red-50'
                      : ball.runsBatter >= 4
                        ? 'border-[#64B37C] bg-white'
                        : 'border-[#93D486]/80 bg-white/95'
                  }`}
                >
                  <div className="flex flex-col items-center gap-1 shrink-0 w-10">
                    <span className="text-[11px] font-bold text-[#457A4C] tabular-nums">
                      {ball.displayOver}
                    </span>
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-black tabular-nums ${badge.bg}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-[#16301B] truncate">
                        {ball.bowler} to {ball.batter}
                      </p>
                      <span className="text-[10px] font-semibold text-[#64B37C] tabular-nums shrink-0">
                        #{ball.seq}
                      </span>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-[#2A4A30] leading-relaxed transition-opacity duration-300">
                      {ball.commentary || (
                        <span className="italic text-[#64B37C]">Generating commentary…</span>
                      )}
                    </p>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
