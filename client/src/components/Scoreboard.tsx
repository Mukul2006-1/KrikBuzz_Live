import { Bell, BellOff, LogOut, Radio, User as UserIcon, WifiOff, RefreshCw } from 'lucide-react';
import type { BallRecord, ConnectionState, ScoreboardSnapshot, User } from '../types';

interface ScoreboardProps {
  scoreboard: ScoreboardSnapshot | null;
  connectionState: ConnectionState;
  user: User | null;
  wicketAlerts: boolean;
  wicketBanner: string | null;
  onToggleAlerts: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

function chipClasses(ball: BallRecord): string {
  if (ball.isWicket) return 'bg-red-500 text-white border-red-600 shadow-sm';
  if (ball.runsBatter === 6)
    return 'bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white border-[#2F6F3E] shadow-sm';
  if (ball.runsBatter === 4)
    return 'bg-[#E8F5DA] text-[#2F6F3E] border-[#4FA36A]/50 font-extrabold';
  if (ball.extraType) return 'bg-sky-50 text-sky-800 border-sky-200';
  return 'bg-white text-[#142918] border-[#D4E6C9]';
}

function chipText(ball: BallRecord): string {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'wide') return ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd';
  if (ball.extraType === 'no-ball') return ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb';
  return String(ball.totalRuns);
}

export function Scoreboard({
  scoreboard,
  connectionState,
  user,
  wicketAlerts,
  wicketBanner,
  onToggleAlerts,
  onOpenAuth,
  onLogout,
}: ScoreboardProps) {
  const statusPill = (() => {
    if (connectionState === 'live') {
      return (
        <span className="kb-pill px-3 py-1 text-xs sm:text-sm">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4FA36A] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#2F6F3E]" />
          </span>
          Live
        </span>
      );
    }
    if (connectionState === 'catching_up' || connectionState === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs sm:text-sm font-semibold text-amber-800 border border-amber-200">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          {connectionState === 'catching_up' ? 'Catching up' : 'Connecting'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs sm:text-sm font-semibold text-red-700 border border-red-200">
        <WifiOff className="h-3.5 w-3.5" />
        Offline
      </span>
    );
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-[#D4E6C9]/80 bg-white/80 backdrop-blur-xl">
      {/* Frosted Light Top Bar */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white shadow-[0_6px_16px_-4px_rgba(47,111,62,0.45)]">
            <Radio className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#142918] truncate">
                Krikbuzz <span className="text-[#2F6F3E]">Live</span>
              </h1>
              {statusPill}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAlerts}
            aria-label={wicketAlerts ? 'Disable wicket alerts' : 'Enable wicket alerts'}
            className={`inline-flex items-center justify-center rounded-xl p-2 sm:p-2.5 border transition cursor-pointer ${
              wicketAlerts
                ? 'bg-[#E8F5DA] border-[#4FA36A]/50 text-[#2F6F3E] shadow-sm'
                : 'bg-white border-[#D4E6C9] text-[#426449] hover:bg-[#F5FBF0]'
            }`}
            title={wicketAlerts ? 'Wicket alerts ON' : 'Enable wicket alerts'}
          >
            {wicketAlerts ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#F5FBF0] border border-[#D4E6C9] px-3 py-2 text-sm font-semibold text-[#142918]">
                <UserIcon className="h-4 w-4 text-[#2F6F3E]" />
                {user.name}
                {user.role === 'admin' && (
                  <span className="ml-1 rounded-md bg-[#2F6F3E] px-1.5 py-0.5 text-[10px] font-black text-white uppercase tracking-wide">
                    Admin
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                className="inline-flex items-center justify-center rounded-xl bg-white border border-[#D4E6C9] p-2 sm:p-2.5 text-[#426449] hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition cursor-pointer"
                title="Log out"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="kb-btn-primary px-4 py-2 text-xs sm:text-sm cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Live Wicket Banner */}
      {wicketBanner && (
        <div
          role="alert"
          className="bg-gradient-to-r from-red-600 via-red-500 to-red-600 text-white text-center text-xs sm:text-sm font-bold px-3 py-1.5 shadow-inner animate-pulse"
        >
          {wicketBanner}
        </div>
      )}

      {/* Hero Live Scoreboard Card */}
      <div className="mx-auto max-w-6xl px-3 pb-3.5 pt-1 sm:px-5" aria-live="polite">
        {!scoreboard ? (
          <div className="h-24 rounded-2xl bg-[#E8F5DA]/60 animate-pulse border border-[#D4E6C9]" />
        ) : (
          <div className="kb-hero-banner p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.08em] text-[#426449] font-bold truncate">
                  {scoreboard.battingTeam} vs {scoreboard.bowlingTeam} · Inn {scoreboard.currentInnings} ({scoreboard.oversLimit} ov)
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span className="text-3xl sm:text-4xl font-black tracking-tight text-[#142918] tabular-nums">
                    {scoreboard.runs}
                    <span className="text-[#4FA36A]">/</span>
                    {scoreboard.wickets}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-[#426449] tabular-nums">
                    ({scoreboard.overs})
                  </span>
                  <span className="kb-pill px-2.5 py-0.5 text-xs sm:text-sm tabular-nums">
                    CRR {scoreboard.runRate.toFixed(2)}
                  </span>
                </div>
                {scoreboard.target !== null && (
                  <p className="mt-1.5 text-xs font-semibold text-[#2F6F3E] tabular-nums">
                    Target <strong>{scoreboard.target}</strong> · Need{' '}
                    <strong>{scoreboard.requiredRuns}</strong> off{' '}
                    <strong>{scoreboard.ballsRemaining}</strong> balls
                    {scoreboard.requiredRunRate !== null
                      ? ` · RRR ${scoreboard.requiredRunRate.toFixed(2)}`
                      : ''}
                  </p>
                )}
                {scoreboard.status === 'completed' && (
                  <p className="mt-1 text-xs font-bold text-[#4FA36A]">
                    Match complete — next demo cycle starting shortly
                  </p>
                )}
              </div>

              {/* Last 6 Balls */}
              <div className="flex flex-col items-start sm:items-end gap-1.5">
                <span className="text-[10px] uppercase tracking-[0.08em] text-[#426449] font-bold">
                  Recent balls
                </span>
                <div className="flex items-center gap-1.5">
                  {scoreboard.lastSixBalls.length === 0 ? (
                    <span className="text-xs text-[#6f8f75]">Waiting for first ball…</span>
                  ) : (
                    scoreboard.lastSixBalls.map((b) => (
                      <span
                        key={b.seq}
                        className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums transition-transform hover:scale-105 ${chipClasses(b)}`}
                        title={`${b.displayOver} — ${b.batter} vs ${b.bowler}`}
                      >
                        {chipText(b)}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* At the Crease: both batters (striker*) + current bowler */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2F6F3E]/12 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {scoreboard.currentBatters.map((bat) => (
                  <span
                    key={bat.name}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 tabular-nums transition ${
                      bat.onStrike
                        ? 'bg-white text-[#142918] font-bold border border-[#4FA36A]/50 shadow-sm ring-2 ring-[#93D486]/40'
                        : 'bg-white/60 text-[#426449] font-medium border border-[#D4E6C9]'
                    }`}
                  >
                    <span>
                      {bat.name}
                      {bat.onStrike ? (
                        <span className="ml-0.5 text-[#2F6F3E] font-black">*</span>
                      ) : null}
                    </span>
                    <span className="font-extrabold text-[#2F6F3E]">
                      {bat.runs}({bat.balls})
                    </span>
                  </span>
                ))}
              </div>
              {scoreboard.currentBowler && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/70 border border-[#D4E6C9] px-2.5 py-1 text-[#426449] font-medium tabular-nums">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[#6f8f75]">
                    Bowler
                  </span>
                  <strong className="text-[#142918]">{scoreboard.currentBowler.name}</strong>
                  <span className="text-[#2F6F3E] font-extrabold">
                    {scoreboard.currentBowler.wickets}-{scoreboard.currentBowler.runs} ({scoreboard.currentBowler.overs})
                  </span>
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
