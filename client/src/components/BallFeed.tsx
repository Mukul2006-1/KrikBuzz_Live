import { Sparkles } from 'lucide-react';
import type { BallRecord, InningsSummary } from '../types';

interface BallFeedProps {
  balls: BallRecord[];
  inningsSummaries: InningsSummary[];
}

function badgeStyle(ball: BallRecord): { bg: string; label: string } {
  if (ball.isWicket) return { bg: 'bg-red-500 text-white shadow-sm', label: 'W' };
  if (ball.runsBatter === 6)
    return {
      bg: 'bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm',
      label: '6',
    };
  if (ball.runsBatter === 4)
    return { bg: 'bg-[#E8F5DA] text-[#2F6F3E] border border-[#4FA36A]/50', label: '4' };
  if (ball.extraType === 'wide')
    return { bg: 'bg-sky-50 text-sky-800 border border-sky-200', label: 'Wd' };
  if (ball.extraType === 'no-ball')
    return { bg: 'bg-sky-50 text-sky-800 border border-sky-200', label: 'Nb' };
  return {
    bg: 'bg-[#F5FBF0] text-[#142918] border border-[#D4E6C9]',
    label: String(ball.totalRuns),
  };
}

export function BallFeed({ balls, inningsSummaries }: BallFeedProps) {
  const reversed = [...balls].sort((a, b) => b.seq - a.seq);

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
          className="kb-hero-banner p-4 kb-animate-in"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#2F6F3E]">
            <Sparkles className="h-4 w-4 text-[#4FA36A]" />
            Innings {sum.innings} Summary · {sum.battingTeam} ({sum.runs}/{sum.wickets} in {sum.overs})
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-[#142918] list-disc list-inside">
            {sum.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      ))}

      {reversed.length === 0 ? (
        <div className="kb-card p-10 text-center">
          <p className="text-sm font-medium text-[#426449]">
            Waiting for live deliveries from the pitch…
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {reversed.map((ball, idx) => {
            const badge = badgeStyle(ball);
            const prev = reversed[idx - 1];
            const showOverDivider =
              prev && (prev.over !== ball.over || prev.innings !== ball.innings);
            const overRuns = overTotals.get(`${ball.innings}-${ball.over}`) ?? 0;

            return (
              <li key={ball.seq} className="space-y-2.5 kb-animate-in">
                {showOverDivider && (
                  <div className="flex items-center gap-3 py-1">
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#4FA36A]/40 to-[#4FA36A]/20" />
                    <span className="kb-pill px-3 py-1 text-[10px] uppercase tracking-wider tabular-nums shadow-sm">
                      {prev.innings !== ball.innings
                        ? `End of Innings ${ball.innings}`
                        : `End of Over ${ball.over + 1} · ${overRuns} run${overRuns === 1 ? '' : 's'}`}
                    </span>
                    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#4FA36A]/40 to-[#4FA36A]/20" />
                  </div>
                )}
                <article
                  className={`kb-card flex gap-3.5 p-3.5 transition ${
                    ball.isWicket
                      ? '!border-red-200 !bg-red-50/85'
                      : ball.runsBatter >= 4
                        ? '!border-[#4FA36A]/40'
                        : ''
                  }`}
                >
                  <div className="flex flex-col items-center gap-1.5 shrink-0 w-10">
                    <span className="text-[11px] font-bold text-[#426449] tabular-nums">
                      {ball.displayOver}
                    </span>
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-black tabular-nums ${badge.bg}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-[#142918] truncate">
                      {ball.bowler} to {ball.batter}
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-[#426449] leading-relaxed transition-opacity duration-300">
                      {ball.commentary || (
                        <span className="italic text-[#6f8f75]">Generating commentary…</span>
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
