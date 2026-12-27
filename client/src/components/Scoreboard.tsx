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
  if (ball.isWicket) return 'bg-red-100 text-red-700 border-red-300';
  if (ball.runsBatter === 6) return 'bg-[#457A4C] text-[#DCEFC4] border-[#457A4C]';
  if (ball.runsBatter === 4) return 'bg-[#64B37C] text-white border-[#457A4C]/50';
  if (ball.extraType) return 'bg-[#93D486]/60 text-[#16301B] border-[#64B37C]';
  return 'bg-[#DCEFC4]/70 text-[#16301B] border-[#93D486]';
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
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEFC4] px-3 py-1 text-xs sm:text-sm font-bold text-[#457A4C] border border-[#93D486]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#64B37C] animate-pulse" />
          Live
        </span>
      );
    }
    if (connectionState === 'catching_up' || connectionState === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs sm:text-sm font-semibold text-amber-800 border border-amber-300">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          {connectionState === 'catching_up' ? 'Catching up' : 'Connecting'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs sm:text-sm font-semibold text-red-700 border border-red-300">
        <WifiOff className="h-3.5 w-3.5" />
        Offline
      </span>
    );
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-[#64B37C]/40 bg-[#457A4C] shadow-md">
      {/* Top Bar */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCEFC4] text-[#457A4C] font-black shadow-sm">
            <Radio className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
                Krikbuzz Live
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
            className={`inline-flex items-center justify-center rounded-lg p-2 sm:p-2.5 border transition cursor-pointer ${
              wicketAlerts
                ? 'bg-[#93D486] border-[#DCEFC4] text-[#16301B]'
                : 'bg-[#36633D] border-[#64B37C]/60 text-[#DCEFC4] hover:bg-[#64B37C]/40'
            }`}
            title={wicketAlerts ? 'Wicket alerts ON' : 'Enable wicket alerts'}
          >
            {wicketAlerts ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#36633D] border border-[#64B37C]/60 px-3 py-2 text-sm font-semibold text-[#DCEFC4]">
                <UserIcon className="h-4 w-4 text-[#93D486]" />
                {user.name}
                {user.role === 'admin' && (
                  <span className="ml-1 rounded bg-[#93D486] px-1.5 py-0.5 text-[11px] font-black text-[#16301B] uppercase">
                    Admin
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                className="inline-flex items-center justify-center rounded-lg bg-[#36633D] border border-[#64B37C]/60 p-2 sm:p-2.5 text-[#DCEFC4] hover:text-white transition cursor-pointer"
                title="Log out"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-[#DCEFC4] px-4 py-2 text-xs sm:text-sm font-bold text-[#457A4C] hover:bg-white transition cursor-pointer shadow-sm"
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
          className="bg-red-600 text-white text-center text-xs sm:text-sm font-bold px-3 py-1.5 animate-pulse"
        >
          {wicketBanner}
        </div>
      )}

      {/* Main Score Strip + At the Crease */}
      <div className="mx-auto max-w-6xl px-3 pb-3 pt-1 sm:px-5" aria-live="polite">
        {!scoreboard ? (
          <div className="h-24 rounded-xl bg-white/80 animate-pulse border border-[#93D486]" />
        ) : (
          <div className="rounded-xl bg-white border border-[#93D486] p-3 sm:p-4 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#457A4C] font-bold truncate">
                  {scoreboard.battingTeam} vs {scoreboard.bowlingTeam} · Inn {scoreboard.currentInnings} ({scoreboard.oversLimit} ov) · Cycle #{scoreboard.cycle}
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <span className="text-3xl sm:text-4xl font-black tracking-tight text-[#16301B] tabular-nums">
                    {scoreboard.runs}/{scoreboard.wickets}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-[#457A4C] tabular-nums">
                    ({scoreboard.overs})
                  </span>
                  <span className="rounded-md bg-[#DCEFC4] px-2 py-0.5 text-xs sm:text-sm font-bold text-[#457A4C] tabular-nums">
                    CRR {scoreboard.runRate.toFixed(2)}
                  </span>
                </div>
                {scoreboard.target !== null && (
                  <p className="mt-1 text-xs font-semibold text-[#457A4C] tabular-nums">
                    Target {scoreboard.target} · Need {scoreboard.requiredRuns} off {scoreboard.ballsRemaining} balls
                    {scoreboard.requiredRunRate !== null
                      ? ` · RRR ${scoreboard.requiredRunRate.toFixed(2)}`
                      : ''}
                  </p>
                )}
                {scoreboard.status === 'completed' && (
                  <p className="mt-1 text-xs font-bold text-[#64B37C]">
                    Match complete — next demo cycle starting shortly
                  </p>
                )}
              </div>

              {/* Last 6 Balls */}
              <div className="flex flex-col items-start sm:items-end gap-1">
                <span className="text-[10px] uppercase tracking-wider text-[#457A4C] font-bold">
                  Recent balls
                </span>
                <div className="flex items-center gap-1.5">
                  {scoreboard.lastSixBalls.length === 0 ? (
                    <span className="text-xs text-[#64B37C]">Waiting for first ball…</span>
                  ) : (
                    scoreboard.lastSixBalls.map((b) => (
                      <span
                        key={b.seq}
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-xs font-bold tabular-nums ${chipClasses(b)}`}
                        title={`${b.displayOver} — ${b.batter} vs ${b.bowler}`}
                      >
                        {chipText(b)}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* At the Crease: BOTH batters (with * for striker) + Current bowler */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCEFC4] pt-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {scoreboard.currentBatters.map((bat) => (
                  <span
                    key={bat.name}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 tabular-nums ${
                      bat.onStrike
                        ? 'bg-[#DCEFC4] text-[#16301B] font-bold border border-[#64B37C]/60'
                        : 'bg-[#F6FBEF] text-[#365B3C] font-medium border border-[#93D486]/50'
                    }`}
                  >
                    <span>
                      {bat.name}
                      {bat.onStrike ? '*' : ''}
                    </span>
                    <span className="font-extrabold text-[#457A4C]">
                      {bat.runs}({bat.balls})
                    </span>
                  </span>
                ))}
              </div>
              {scoreboard.currentBowler && (
                <span className="inline-flex items-center gap-1.5 text-[#365B3C] font-medium tabular-nums">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[#64B37C]">
                    Bowler:
                  </span>
                  <strong className="text-[#16301B]">{scoreboard.currentBowler.name}</strong>
                  <span className="text-[#457A4C] font-bold">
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
