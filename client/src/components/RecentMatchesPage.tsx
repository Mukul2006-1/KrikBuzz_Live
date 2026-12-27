import { useState } from 'react';
import { Award, Calendar, ChevronDown, ChevronUp, ClipboardList, MapPin } from 'lucide-react';
import { RECENT_MATCHES } from '../data/cricketHub';

export function RecentMatchesPage() {
  const [openId, setOpenId] = useState<string>(RECENT_MATCHES[0].id);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#64B37C] bg-[#457A4C] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCEFC4] text-[#457A4C]">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Recent Matches Scorecard
              </h2>
              <p className="text-xs sm:text-sm text-[#DCEFC4]">
                Full batting & bowling archives from recently completed fixtures
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#93D486] px-3 py-1 text-[11px] font-bold text-[#16301B]">
            Archive Sample
          </span>
        </div>
      </section>

      {/* Match Cards */}
      <div className="space-y-4">
        {RECENT_MATCHES.map((m) => {
          const isOpen = openId === m.id;
          return (
            <article
              key={m.id}
              className="rounded-xl border border-[#93D486] bg-white overflow-hidden shadow-sm"
            >
              {/* Summary Header */}
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? '' : m.id)}
                className="w-full text-left p-4 hover:bg-[#F6FBEF] transition cursor-pointer"
                aria-expanded={isOpen}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#64B37C]">
                  <span>{m.series}</span>
                  <span className="rounded-full bg-[#DCEFC4] px-2.5 py-0.5 text-[#457A4C]">
                    {m.format} · Completed
                  </span>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-sm sm:text-base font-extrabold text-[#16301B] tabular-nums">
                    <span>{m.teamA}</span>
                    <span>{m.scoreA}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm sm:text-base font-extrabold text-[#16301B] tabular-nums">
                    <span>{m.teamB}</span>
                    <span>{m.scoreB}</span>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCEFC4] pt-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-[#457A4C]">{m.result}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#365B3C]">
                      <Award className="h-3.5 w-3.5 text-[#64B37C]" /> Player of the Match:{' '}
                      <strong className="text-[#16301B]">{m.potm}</strong>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#DCEFC4] px-2.5 py-1 text-xs font-bold text-[#457A4C]">
                    {isOpen ? 'Hide Scorecard' : 'View Scorecard'}
                    {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#64B37C]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {m.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {m.venue}
                  </span>
                </div>
              </button>

              {/* Expandable Full Scorecard */}
              {isOpen && (
                <div className="border-t border-[#93D486] bg-[#F6FBEF] p-3 sm:p-4 space-y-4">
                  {m.innings.map((inn) => (
                    <div
                      key={inn.team}
                      className="rounded-xl border border-[#93D486] bg-white overflow-hidden"
                    >
                      <div className="flex items-center justify-between bg-[#457A4C] px-3.5 py-2 text-xs font-bold text-white">
                        <span>{inn.team} Innings</span>
                        <span className="text-[#DCEFC4] tabular-nums">
                          {inn.score} ({inn.overs} ov)
                        </span>
                      </div>

                      <div className="overflow-x-auto p-3 space-y-4">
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
                            {inn.batters.map((b) => (
                              <tr key={b.name}>
                                <td className="py-2 pr-2">
                                  <div className="font-bold text-[#16301B]">{b.name}</div>
                                  <div className="text-[10px] text-[#64B37C]">{b.dismissal}</div>
                                </td>
                                <td className="py-2 px-1.5 text-right font-black text-[#16301B]">
                                  {b.runs}
                                </td>
                                <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.balls}</td>
                                <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.fours}</td>
                                <td className="py-2 px-1.5 text-right text-[#365B3C]">{b.sixes}</td>
                                <td className="py-2 pl-1.5 text-right font-semibold text-[#457A4C]">
                                  {b.sr}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <table className="w-full text-left text-xs tabular-nums">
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
                            {inn.bowlers.map((bw) => (
                              <tr key={bw.name}>
                                <td className="py-2 pr-2 font-bold text-[#16301B]">{bw.name}</td>
                                <td className="py-2 px-1.5 text-right text-[#365B3C]">
                                  {bw.overs}
                                </td>
                                <td className="py-2 px-1.5 text-right text-[#365B3C]">{bw.runs}</td>
                                <td className="py-2 px-1.5 text-right font-black text-[#457A4C]">
                                  {bw.wickets}
                                </td>
                                <td className="py-2 pl-1.5 text-right text-[#365B3C]">
                                  {bw.econ}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

