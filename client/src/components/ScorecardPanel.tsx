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
      <div className="rounded-xl border border-[#93D486] bg-white p-6 text-center text-sm font-medium text-[#457A4C] shadow-sm">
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
          <h2 className="text-sm font-extrabold text-[#16301B]">Scorecard</h2>
          {connectionState === 'offline' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300">
              <WifiOff className="h-3 w-3" /> Cached offline
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1 rounded-lg border border-[#64B37C] bg-white px-2.5 py-1 text-xs font-semibold text-[#457A4C] hover:bg-[#93D486]/30 cursor-pointer shadow-sm"
        >
          <RefreshCw className="h-3 w-3" /> Refresh
        </button>
      </div>

      {inningsList.map(({ label, data }) => (
        <div
          key={label}
          className="rounded-xl border border-[#93D486] bg-white overflow-hidden shadow-sm"
        >
          <div className="flex items-center justify-between bg-[#457A4C] px-3.5 py-2">
            <span className="text-xs font-bold text-white">
              {label} · {data.battingTeam}
            </span>
            <span className="text-xs font-black text-[#DCEFC4] tabular-nums">
              {data.runs}/{data.wickets} ({data.oversString})
            </span>
          </div>

          <div className="overflow-x-auto p-3">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#93D486] text-[#457A4C]">
                  <th className="pb-1.5 pr-2">Batter</th>
                  <th className="pb-1.5 px-1.5 text-right">R</th>
                  <th className="pb-1.5 px-1.5 text-right">B</th>
                  <th className="pb-1.5 px-1.5 text-right">4s</th>
                  <th className="pb-1.5 px-1.5 text-right">6s</th>
                  <th className="pb-1.5 pl-1.5 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCEFC4]">
                {data.batters.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-3 text-center text-[#64B37C]">
                      No batting stats yet
                    </td>
                  </tr>
                ) : (
                  data.batters.map((b) => (
                    <tr key={b.name} className={b.onStrike ? 'bg-[#DCEFC4]/50' : ''}>
                      <td className="py-2 pr-2">
                        <div className="font-bold text-[#16301B]">
                          {b.name}
                          {b.onStrike ? (
                            <span className="ml-0.5 text-[#457A4C]" title="On strike">
                              *
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] text-[#64B37C]">
                          {b.isOut ? b.dismissal : b.onStrike ? 'batting (on strike)' : 'not out'}
                        </div>
                      </td>
                      <td className="py-2 px-1.5 text-right font-black text-[#16301B]">{b.runs}</td>
                      <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.balls}</td>
                      <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.fours}</td>
                      <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.sixes}</td>
                      <td className="py-2 pl-1.5 text-right text-[#457A4C] font-semibold">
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
                  <tr className="border-b border-[#93D486] text-[#457A4C]">
                    <th className="pb-1.5 pr-2">Bowler</th>
                    <th className="pb-1.5 px-1.5 text-right">O</th>
                    <th className="pb-1.5 px-1.5 text-right">R</th>
                    <th className="pb-1.5 px-1.5 text-right">W</th>
                    <th className="pb-1.5 pl-1.5 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCEFC4]">
                  {data.bowlers.map((bw) => (
                    <tr key={bw.name}>
                      <td className="py-2 pr-2 font-bold text-[#16301B]">{bw.name}</td>
                      <td className="py-2 px-1.5 text-right text-[#365B3C]">{bw.overs}</td>
                      <td className="py-2 px-1.5 text-right text-[#365B3C]">{bw.runs}</td>
                      <td className="py-2 px-1.5 text-right font-black text-[#457A4C]">
                        {bw.wickets}
                      </td>
                      <td className="py-2 pl-1.5 text-right text-[#365B3C] font-medium">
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
