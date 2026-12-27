import { useState } from 'react';
import { Calendar, Globe, MapPin, Trophy } from 'lucide-react';
import { ICC_EVENTS, ICC_FIXTURES } from '../data/cricketHub';

type FormatFilter = 'All' | 'ODI' | 'T20I' | 'Test';

export function IccPage() {
  const [format, setFormat] = useState<FormatFilter>('All');

  const filtered =
    format === 'All' ? ICC_FIXTURES : ICC_FIXTURES.filter((f) => f.format === format);

  return (
    <div className="space-y-6 kb-animate-in">
      {/* Light Hero Banner */}
      <section className="kb-hero-banner p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#142918]">
                Upcoming ICC Events & Matches
              </h2>
              <p className="text-xs sm:text-sm text-[#426449]">
                Major global tournaments, WTC fixtures, and international series
              </p>
            </div>
          </div>
          <span className="kb-pill px-3 py-1 text-[11px]">Sample Schedule</span>
        </div>
      </section>

      {/* Major Events Grid */}
      <section aria-label="Major ICC tournaments" className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#2F6F3E]" />
          <h3 className="text-sm sm:text-base font-extrabold text-[#142918]">
            Major ICC Tournaments
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {ICC_EVENTS.map((ev) => (
            <article key={ev.id} className="kb-card kb-card-hover p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="kb-pill px-2.5 py-0.5 text-[11px]">{ev.format}</span>
                <span className="text-[11px] font-semibold text-[#6f8f75]">{ev.status}</span>
              </div>
              <h4 className="mt-2.5 text-base font-extrabold text-[#142918]">{ev.name}</h4>
              <p className="mt-1 text-xs sm:text-sm text-[#426449] leading-relaxed">
                {ev.highlight}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#E8F5DA] pt-2.5 text-xs font-medium text-[#2F6F3E]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {ev.window}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {ev.host}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-semibold text-[#6f8f75]">{ev.teams}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Upcoming Fixtures */}
      <section aria-label="Upcoming ICC matches" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold text-[#142918]">
            Upcoming International Fixtures
          </h3>
          <div className="flex items-center gap-1.5">
            {(['All', 'ODI', 'T20I', 'Test'] as FormatFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  format === f
                    ? 'bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-sm'
                    : 'bg-white border border-[#D4E6C9] text-[#426449] hover:bg-[#E8F5DA]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((fx) => (
            <article key={fx.id} className="kb-card kb-card-hover p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-[#6f8f75] truncate">
                  {fx.event} · {fx.stage}
                </span>
                <span className="kb-pill px-2 py-0.5 text-[10px] shrink-0">{fx.format}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-base font-black text-[#142918]">
                <span>{fx.teamA}</span>
                <span className="text-xs font-bold text-[#6f8f75] uppercase">vs</span>
                <span>{fx.teamB}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F5DA] pt-2.5 text-xs text-[#426449]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#2F6F3E]">
                  <Calendar className="h-3.5 w-3.5" /> {fx.date} · {fx.timeIst}
                </span>
                <span className="inline-flex items-center gap-1 truncate max-w-full">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4FA36A]" /> {fx.venue}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
