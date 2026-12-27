import { useState } from 'react';
import { Award, Calendar, ChevronDown, ChevronUp, ClipboardList, MapPin } from 'lucide-react';
import { RECENT_MATCHES } from '../data/cricketHub';

export function RecentMatchesPage() {
  const [openId, setOpenId] = useState<string>(RECENT_MATCHES[0].id);

  return (
    <div className="space-y-5 kb-animate-in">
      {/* Light Hero Banner */}
      <section className="kb-hero-banner p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#142918]">
                Recent Matches Scorecard
              </h2>
              <p className="text-xs sm:text-sm text-[#426449]">
                Full batting & bowling archives from recently completed fixtures
              </p>
            </div>
          </div>
          <span className="kb-pill px-3 py-1 text-[11px]">Archive Sample</span>
        </div>
      </section>

      {/* Match Cards */}
      <div className="space-y-4">
        {RECENT_MATCHES.map((m) => {
          const isOpen = openId === m.id;
          return (
            <article key={m.id} className="kb-card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? '' : m.id)}
                className="w-full text-left p-4 sm:p-5 hover:bg-[#F8FCF4] transition cursor-pointer"
                aria-expanded={isOpen}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#6f8f75]">
                  <span>{m.series}</span>
                  <span className="kb-pill px-2.5 py-0.5 text-[10px]">
                    {m.format} · Completed
                  </span>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-sm sm:text-base font-extrabold text-[#142918] tabular-nums">
                    <span>{m.teamA}</span>
                    <span>{m.scoreA}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm sm:text-base font-extrabold text-[#142918] tabular-nums">
                    <span>{m.teamB}</span>
                    <span>{m.scoreB}</span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F5DA] pt-3">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-[#2F6F3E]">{m.result}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#426449]">
                      <Award className="h-3.5 w-3.5 text-[#4FA36A]" /> Player of the Match:{' '}
                      <strong className="text-[#142918]">{m.potm}</strong>
                    </p>
                  </div>
                  <span className="kb-btn-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs">
                    {isOpen ? 'Hide Scorecard' : 'View Scorecard'}
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#6f8f75]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {m.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {m.venue}
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-[#D4E6C9] bg-[#F5FBF0]/70 p-3.5 sm:p-4 space-y-4">
                  {m.innings.map((inn) => (
                    <div
                      key={inn.team}
                      className="rounded-xl border border-[#D4E6C9] bg-white overflow-hidden shadow-sm"
                    >
                      <div className="flex items-center justify-between bg-gradient-to-r from-[#2F6F3E] to-[#4FA36A] px-4 py-2 text-xs font-bold text-white">
                        <span>{inn.team} Innings</span>
                        <span className="text-[#E8F5DA] tabular-nums">
                          {inn.score} ({inn.overs} ov)
                        </span>
                      </div>

                      <div className="overflow-x-auto p-3.5 space-y-4">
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
                            {inn.batters.map((b) => (
                              <tr key={b.name}>
                                <td className="py-2 pr-2">
                                  <div className="font-bold text-[#142918]">{b.name}</div>
                                  <div className="text-[10px] text-[#6f8f75]">{b.dismissal}</div>
                                </td>
                                <td className="py-2 px-1.5 text-right font-black text-[#142918]">
                                  {b.runs}
                                </td>
                                <td className="py-2 px-1.5 text-right text-[#426449]">{b.balls}</td>
                                <td className="py-2 px-1.5 text-right text-[#426449]">{b.fours}</td>
                                <td className="py-2 px-1.5 text-right text-[#426449]">{b.sixes}</td>
                                <td className="py-2 pl-1.5 text-right font-semibold text-[#2F6F3E]">
                                  {b.sr}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <table className="w-full text-left text-xs tabular-nums">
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
                            {inn.bowlers.map((bw) => (
                              <tr key={bw.name}>
                                <td className="py-2 pr-2 font-bold text-[#142918]">{bw.name}</td>
                                <td className="py-2 px-1.5 text-right text-[#426449]">
                                  {bw.overs}
                                </td>
                                <td className="py-2 px-1.5 text-right text-[#426449]">{bw.runs}</td>
                                <td className="py-2 px-1.5 text-right font-black text-[#2F6F3E]">
                                  {bw.wickets}
                                </td>
                                <td className="py-2 pl-1.5 text-right text-[#426449]">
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
