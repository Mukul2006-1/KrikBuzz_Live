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
    <div className="space-y-5 kb-animate-in">
      {/* Light Hero Banner */}
      <section className="kb-hero-banner p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#142918]">
                Upcoming IPL Matches
              </h2>
              <p className="text-xs sm:text-sm text-[#426449]">
                Blockbuster rivalries, prime-time fixtures, and venue schedule (IST)
              </p>
            </div>
          </div>
          <span className="kb-pill px-3 py-1 text-[11px]">Sample Schedule</span>
        </div>
      </section>

      {/* Team Filter Chips */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by IPL team">
        {TEAM_CODES.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setTeam(code)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              team === code
                ? 'bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm'
                : 'bg-white border border-[#D4E6C9] text-[#426449] hover:bg-[#E8F5DA]'
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      {/* Fixtures Grid */}
      {filtered.length === 0 ? (
        <div className="kb-card p-8 text-center text-sm font-medium text-[#426449]">
          No upcoming fixtures for {team} in this preview window.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((m) => (
            <article key={m.id} className="kb-card kb-card-hover p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="kb-pill px-2.5 py-0.5 text-[11px] tabular-nums">
                  Match #{m.matchNo}
                </span>
                {m.tag && (
                  <span className="rounded-full bg-[#F5FBF0] border border-[#D4E6C9] px-2.5 py-0.5 text-[10px] font-bold text-[#2F6F3E]">
                    {m.tag}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 flex items-center gap-2">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-[11px] font-black text-white shadow-sm">
                    {m.shortA}
                  </span>
                  <span className="text-sm font-extrabold text-[#142918] truncate">{m.teamA}</span>
                </div>
                <span className="text-xs font-black text-[#6f8f75]">VS</span>
                <div className="min-w-0 flex-1 flex items-center justify-end gap-2">
                  <span className="text-sm font-extrabold text-[#142918] truncate">{m.teamB}</span>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F5DA] border border-[#4FA36A]/40 text-[11px] font-black text-[#2F6F3E]">
                    {m.shortB}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F5DA] pt-2.5 text-xs text-[#426449]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#2F6F3E]">
                  <Calendar className="h-3.5 w-3.5" /> {m.date} · {m.timeIst}
                </span>
                <span className="inline-flex items-center gap-1 truncate max-w-full">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4FA36A]" /> {m.venue}, {m.city}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
