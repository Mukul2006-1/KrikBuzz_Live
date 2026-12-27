import { useState } from 'react';
import { Calendar, Globe, MapPin, Trophy } from 'lucide-react';
import { ICC_EVENTS, ICC_FIXTURES } from '../data/cricketHub';

type FormatFilter = 'All' | 'ODI' | 'T20I' | 'Test';

export function IccPage() {
  const [format, setFormat] = useState<FormatFilter>('All');

  const filtered =
    format === 'All' ? ICC_FIXTURES : ICC_FIXTURES.filter((f) => f.format === format);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#64B37C] bg-[#457A4C] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCEFC4] text-[#457A4C]">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Upcoming ICC Events & Matches
              </h2>
              <p className="text-xs sm:text-sm text-[#DCEFC4]">
                Major global tournaments, WTC fixtures, and international series
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#93D486] px-3 py-1 text-[11px] font-bold text-[#16301B]">
            Sample Schedule
          </span>
        </div>
      </section>

      {/* Major Events Grid */}
      <section aria-label="Major ICC tournaments" className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#457A4C]" />
          <h3 className="text-sm sm:text-base font-extrabold text-[#16301B]">
            Major ICC Tournaments
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {ICC_EVENTS.map((ev) => (
            <article
              key={ev.id}
              className="rounded-xl border border-[#93D486] bg-white p-4 shadow-sm hover:border-[#457A4C] transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#DCEFC4] px-2.5 py-0.5 text-[11px] font-bold text-[#457A4C] border border-[#93D486]">
                  {ev.format}
                </span>
                <span className="text-[11px] font-semibold text-[#64B37C]">{ev.status}</span>
              </div>
              <h4 className="mt-2.5 text-base font-extrabold text-[#16301B]">{ev.name}</h4>
              <p className="mt-1 text-xs sm:text-sm text-[#365B3C] leading-relaxed">
                {ev.highlight}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#DCEFC4] pt-2.5 text-xs font-medium text-[#457A4C]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {ev.window}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {ev.host}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-semibold text-[#64B37C]">{ev.teams}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Upcoming Fixtures */}
      <section aria-label="Upcoming ICC matches" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold text-[#16301B]">
            Upcoming International Fixtures
          </h3>
          <div className="flex items-center gap-1.5">
            {(['All', 'ODI', 'T20I', 'Test'] as FormatFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  format === f
                    ? 'bg-[#457A4C] text-[#DCEFC4] shadow-sm'
                    : 'bg-white border border-[#93D486] text-[#457A4C] hover:bg-[#93D486]/30'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((fx) => (
            <article
              key={fx.id}
              className="rounded-xl border border-[#93D486] bg-white p-4 shadow-sm flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-[#64B37C] truncate">{fx.event} · {fx.stage}</span>
                <span className="rounded bg-[#DCEFC4] px-2 py-0.5 text-[#457A4C] shrink-0">
                  {fx.format}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-base font-black text-[#16301B]">
                <span>{fx.teamA}</span>
                <span className="text-xs font-bold text-[#64B37C] uppercase">vs</span>
                <span>{fx.teamB}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCEFC4] pt-2 text-xs text-[#365B3C]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#457A4C]">
                  <Calendar className="h-3.5 w-3.5" /> {fx.date} · {fx.timeIst}
                </span>
                <span className="inline-flex items-center gap-1 truncate max-w-full">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64B37C]" /> {fx.venue}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

