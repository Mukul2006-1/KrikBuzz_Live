import { useEffect } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import type { ConnectionState, MatchAnalytics } from '../types';

interface ScorecardPanelProps {
  analytics: MatchAnalytics | null;
  connectionState: ConnectionState;
  onRefresh: () => void;
}

export function ScorecardPanel({ analytics, connectionState, onRefresh }: ScorecardPanelProps) {
  useEffect(() => {
    onRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!analytics) {
    return (
      <div className="kb-card p-8 text-center text-sm font-medium text-[#426449]">
        Loading scorecard…
      </div>
    );
  }

  const inningsList = [
    { label: 'Innings 1', data: analytics.innings1 },
    ...(analytics.innings2.batters.length > 0
      ? [{ label: 'Innings 2', data: analytics.innings2 }]
      : []),
  ];

  return (
    <section aria-label="Full scorecard" className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-extrabold text-[#142918]">Scorecard</h2>
          {connectionState === 'offline' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
              <WifiOff className="h-3 w-3" /> Cached offline
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="kb-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {inningsList.map(({ label, data }) => (
        <div key={label} className="kb-card overflow-hidden">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#2F6F3E] to-[#4FA36A] px-4 py-2.5">
            <span className="text-xs sm:text-sm font-bold text-white">
              {label} · {data.battingTeam}
            </span>
            <span className="text-xs sm:text-sm font-black text-[#E8F5DA] tabular-nums">
              {data.runs}/{data.wickets} ({data.oversString})
            </span>
          </div>

          <div className="overflow-x-auto p-3.5">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#D4E6C9] text-[#426449]">
                  <th className="pb-2 pr-2">Batter</th>
                  <th className="pb-2 px-1.5 text-right">R</th>
                  <th className="pb-2 px-1.5 text-right">B</th>
                  <th className="pb-2 px-1.5 text-right">4s</th>
                  <th className="pb-2 px-1.5 text-right">6s</th>
                  <th className="pb-2 pl-1.5 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F5DA]">
                {data.batters.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-[#6f8f75]">
                      No batting stats yet
                    </td>
                  </tr>
                ) : (
                  data.batters.map((b) => (
                    <tr key={b.name} className={b.onStrike ? 'bg-[#E8F5DA]/60' : ''}>
                      <td className="py-2 pr-2">
                        <div className="font-bold text-[#142918]">
                          {b.name}
                          {b.onStrike ? (
                            <span className="ml-0.5 text-[#2F6F3E]" title="On strike">
                              *
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] text-[#6f8f75]">
                          {b.isOut ? b.dismissal : b.onStrike ? 'batting (on strike)' : 'not out'}
                        </div>
                      </td>
                      <td className="py-2 px-1.5 text-right font-black text-[#142918]">{b.runs}</td>
                      <td className="py-2 px-1.5 text-right text-[#426449]">{b.balls}</td>
                      <td className="py-2 px-1.5 text-right text-[#426449]">{b.fours}</td>
                      <td className="py-2 px-1.5 text-right text-[#426449]">{b.sixes}</td>
                      <td className="py-2 pl-1.5 text-right text-[#2F6F3E] font-semibold">
                        {b.strikeRate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {data.bowlers.length > 0 && (
              <table className="w-full text-left text-xs tabular-nums mt-4">
                <thead>
                  <tr className="border-b border-[#D4E6C9] text-[#426449]">
                    <th className="pb-2 pr-2">Bowler</th>
                    <th className="pb-2 px-1.5 text-right">O</th>
                    <th className="pb-2 px-1.5 text-right">R</th>
                    <th className="pb-2 px-1.5 text-right">W</th>
                    <th className="pb-2 pl-1.5 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F5DA]">
                  {data.bowlers.map((bw) => (
                    <tr key={bw.name}>
                      <td className="py-2 pr-2 font-bold text-[#142918]">{bw.name}</td>
                      <td className="py-2 px-1.5 text-right text-[#426449]">{bw.overs}</td>
                      <td className="py-2 px-1.5 text-right text-[#426449]">{bw.runs}</td>
                      <td className="py-2 px-1.5 text-right font-black text-[#2F6F3E]">
                        {bw.wickets}
                      </td>
                      <td className="py-2 pl-1.5 text-right text-[#426449] font-medium">
                        {bw.economy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
