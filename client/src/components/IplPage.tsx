import { useState } from 'react';
import { Calendar, Flame, MapPin } from 'lucide-react';
import { IPL_FIXTURES } from '../data/cricketHub';

const TEAM_CODES = ['All', 'MI', 'CSK', 'RCB', 'KKR', 'SRH', 'RR', 'GT', 'DC', 'LSG', 'PBKS'];

export function IplPage() {
  const [team, setTeam] = useState('All');

  const filtered =
    team === 'All'
      ? IPL_FIXTURES
      : IPL_FIXTURES.filter((m) => m.shortA === team || m.shortB === team);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#64B37C] bg-[#457A4C] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCEFC4] text-[#457A4C]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Upcoming IPL Matches
              </h2>
              <p className="text-xs sm:text-sm text-[#DCEFC4]">
                Blockbuster rivalries, prime-time fixtures, and venue schedule (IST)
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#93D486] px-3 py-1 text-[11px] font-bold text-[#16301B]">
            Sample Schedule
          </span>
        </div>
      </section>

      {/* Team Filter Chips */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by IPL team">
        {TEAM_CODES.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setTeam(code)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
              team === code
                ? 'bg-[#457A4C] text-[#DCEFC4] shadow-sm'
                : 'bg-white border border-[#93D486] text-[#457A4C] hover:bg-[#93D486]/35'
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      {/* Fixtures Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#93D486] bg-white p-8 text-center text-sm font-medium text-[#457A4C]">
          No upcoming fixtures for {team} in this preview window.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((m) => (
            <article
              key={m.id}
              className="rounded-xl border border-[#93D486] bg-white p-4 shadow-sm hover:border-[#457A4C] transition space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-[#DCEFC4] px-2 py-0.5 text-[11px] font-black text-[#457A4C] tabular-nums">
                  Match #{m.matchNo}
                </span>
                {m.tag && (
                  <span className="rounded-full bg-[#93D486]/55 px-2.5 py-0.5 text-[10px] font-bold text-[#16301B]">
                    {m.tag}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#457A4C] text-[11px] font-black text-[#DCEFC4]">
                      {m.shortA}
                    </span>
                    <span className="text-sm font-extrabold text-[#16301B] truncate">
                      {m.teamA}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black text-[#64B37C]">VS</span>
                <div className="min-w-0 flex-1 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-sm font-extrabold text-[#16301B] truncate">
                      {m.teamB}
                    </span>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#64B37C] text-[11px] font-black text-white">
                      {m.shortB}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCEFC4] pt-2.5 text-xs text-[#365B3C]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#457A4C]">
                  <Calendar className="h-3.5 w-3.5" /> {m.date} · {m.timeIst}
                </span>
                <span className="inline-flex items-center gap-1 truncate max-w-full">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64B37C]" /> {m.venue}, {m.city}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

