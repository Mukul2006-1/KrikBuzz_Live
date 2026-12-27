import { useState } from 'react';
import {
  ClipboardList,
  Flame,
  Globe,
  MessageCircle,
  Radio,
  Sparkles,
  TableProperties,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useLiveMatch } from './hooks/useLiveMatch';
import { api } from './api';
import { Scoreboard } from './components/Scoreboard';
import { BallFeed } from './components/BallFeed';
import { PredictionsPanel } from './components/PredictionsPanel';
import { ChatPanel } from './components/ChatPanel';
import { AskPanel } from './components/AskPanel';
import { ScorecardPanel } from './components/ScorecardPanel';
import { AuthModal } from './components/AuthModal';
import { IccPage } from './components/IccPage';
import { IplPage } from './components/IplPage';
import { RecentMatchesPage } from './components/RecentMatchesPage';

type Tab = 'feed' | 'predict' | 'chat' | 'ask' | 'scorecard';
type Page = 'live' | 'icc' | 'ipl' | 'recent';

const MATCH_ID = 'demo';

export function App() {
  const { user, login, signup, logout } = useAuth();
  const [page, setPage] = useState<Page>('live');
  const [tab, setTab] = useState<Tab>('feed');
  const [authOpen, setAuthOpen] = useState(false);
  const [wicketAlerts, setWicketAlerts] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simFeedback, setSimFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const {
    scoreboard,
    balls,
    chatMessages,
    leaderboard,
    analytics,
    serverStatus,
    connectionState,
    error,
    wicketBanner,
    refreshAnalytics,
    refreshLeaderboard,
    retry,
  } = useLiveMatch(MATCH_ID, wicketAlerts);

  const handleToggleAlerts = async () => {
    if (wicketAlerts) {
      setWicketAlerts(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setWicketAlerts(true);
      return;
    }
    if (Notification.permission === 'granted') {
      setWicketAlerts(true);
      return;
    }
    const perm = await Notification.requestPermission();
    setWicketAlerts(perm === 'granted');
  };

  const handleSimulate = async (payload: Record<string, unknown> = {}, label = 'Random') => {
    if (!user || user.role !== 'admin') return;
    setSimulating(true);
    setSimFeedback({ type: 'ok', text: `Bowling ${label}…` });
    try {
      const res = await api.simulateBall(MATCH_ID, payload);
      const outcome = res.ball.isWicket
        ? `WICKET (${res.ball.wicketType || 'out'})`
        : res.ball.extraType
          ? `${res.ball.extraType.toUpperCase()} +${res.ball.totalRuns}`
          : `${res.ball.totalRuns} run${res.ball.totalRuns === 1 ? '' : 's'}`;
      setSimFeedback({
        type: 'ok',
        text: `Bowled ${res.ball.displayOver}: ${outcome} (#${res.ball.seq})`,
      });
      window.setTimeout(() => setSimFeedback(null), 3000);
    } catch (err) {
      const msg = (err as Error).message || 'Failed to simulate delivery';
      setSimFeedback({
        type: 'err',
        text: msg.includes('Authentication') || msg.includes('Invalid')
          ? `${msg} — please log out and sign in again.`
          : msg,
      });
    } finally {
      setSimulating(false);
    }
  };

  const tabs: { id: Tab; label: string; icon: typeof Radio }[] = [
    { id: 'feed', label: 'Live', icon: Radio },
    { id: 'predict', label: 'Predict', icon: Trophy },
    { id: 'chat', label: 'Chat', icon: MessageCircle },
    { id: 'ask', label: 'Ask AI', icon: Sparkles },
    { id: 'scorecard', label: 'Card', icon: TableProperties },
  ];

  return (
    <div className="min-h-screen bg-[#DCEFC4] text-[#16301B] pb-20 md:pb-8">
      <Scoreboard
        scoreboard={scoreboard}
        connectionState={connectionState}
        user={user}
        wicketAlerts={wicketAlerts}
        wicketBanner={wicketBanner}
        onToggleAlerts={handleToggleAlerts}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={logout}
      />

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-5 space-y-4">
        {/* Top Site Page Navigation */}
        <nav
          aria-label="Krikbuzz sections"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {(
            [
              { id: 'live', label: 'Live Match', icon: Radio },
              { id: 'icc', label: 'ICC Events', icon: Globe },
              { id: 'ipl', label: 'IPL Matches', icon: Flame },
              { id: 'recent', label: 'Recent Scorecards', icon: ClipboardList },
            ] as { id: Page; label: string; icon: typeof Radio }[]
          ).map(({ id, label, icon: Icon }) => {
            const active = page === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPage(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#457A4C] text-[#DCEFC4] shadow-sm'
                    : 'bg-white text-[#457A4C] border border-[#93D486] hover:bg-[#93D486]/35'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {page === 'icc' && <IccPage />}
        {page === 'ipl' && <IplPage />}
        {page === 'recent' && <RecentMatchesPage />}

        {page === 'live' && error && !scoreboard && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={retry}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Desktop Split Layout */}
        {page === 'live' && (
        <div className="hidden md:grid md:grid-cols-12 md:gap-5">
          {/* Left column: Feed & Scorecard toggle */}
          <div className="md:col-span-7 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#64B37C]/50 pb-2">
              {(['feed', 'scorecard', 'ask'] as Tab[]).map((t) => {
                const active = tab === t || (tab !== 'scorecard' && tab !== 'ask' && t === 'feed');
                const label =
                  t === 'feed'
                    ? 'Ball-by-ball Commentary'
                    : t === 'scorecard'
                      ? 'Scorecard'
                      : 'Ask the Match';
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#457A4C] text-[#DCEFC4] shadow-sm'
                        : 'text-[#457A4C] hover:bg-[#93D486]/40'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {tab === 'scorecard' ? (
              <ScorecardPanel
                analytics={analytics}
                connectionState={connectionState}
                onRefresh={refreshAnalytics}
              />
            ) : tab === 'ask' ? (
              <AskPanel matchId={MATCH_ID} serverStatus={serverStatus} />
            ) : (
              <BallFeed balls={balls} inningsSummaries={scoreboard?.inningsSummaries || []} />
            )}
          </div>

          {/* Right column: Predictions & Chat always accessible */}
          <div className="md:col-span-5 space-y-4">
            <PredictionsPanel
              matchId={MATCH_ID}
              scoreboard={scoreboard}
              leaderboard={leaderboard}
              user={user}
              onOpenAuth={() => setAuthOpen(true)}
              onPredictionSaved={refreshLeaderboard}
            />
            <ChatPanel
              matchId={MATCH_ID}
              messages={chatMessages}
              user={user}
              onOpenAuth={() => setAuthOpen(true)}
            />
            {user?.role === 'admin' && (
              <section
                aria-label="Admin delivery controls"
                className="rounded-xl border border-[#93D486] bg-white p-3.5 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#457A4C]">
                    <Zap className="h-3.5 w-3.5" /> Admin Controls
                  </span>
                  <span className="rounded bg-[#DCEFC4] px-2 py-0.5 text-[10px] font-bold text-[#457A4C]">
                    Manual Bowl
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'Random', payload: {}, cls: 'bg-[#93D486] text-[#16301B]' },
                    { label: '0', payload: { runsBatter: 0 }, cls: 'bg-[#DCEFC4] text-[#16301B]' },
                    { label: '1', payload: { runsBatter: 1 }, cls: 'bg-[#DCEFC4] text-[#16301B]' },
                    { label: '4', payload: { runsBatter: 4 }, cls: 'bg-[#64B37C] text-white' },
                    { label: '6', payload: { runsBatter: 6 }, cls: 'bg-[#457A4C] text-[#DCEFC4]' },
                    { label: 'Wd', payload: { extraType: 'wide', runsBatter: 0, extras: 1 }, cls: 'bg-sky-100 text-sky-900' },
                    { label: 'W', payload: { runsBatter: 0, isWicket: true, wicketType: 'caught' }, cls: 'bg-red-600 text-white' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      disabled={simulating}
                      onClick={() => handleSimulate(p.payload, p.label)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border border-black/10 hover:brightness-95 disabled:opacity-50 transition cursor-pointer ${p.cls}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {simFeedback && (
                  <p
                    role="status"
                    className={`text-xs font-semibold ${
                      simFeedback.type === 'err' ? 'text-red-600' : 'text-[#457A4C]'
                    }`}
                  >
                    {simFeedback.text}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
        )}

        {/* Mobile Tabbed View */}
        {page === 'live' && (
        <div className="md:hidden">
          {tab === 'feed' && (
            <BallFeed balls={balls} inningsSummaries={scoreboard?.inningsSummaries || []} />
          )}
          {tab === 'predict' && (
            <PredictionsPanel
              matchId={MATCH_ID}
              scoreboard={scoreboard}
              leaderboard={leaderboard}
              user={user}
              onOpenAuth={() => setAuthOpen(true)}
              onPredictionSaved={refreshLeaderboard}
            />
          )}
          {tab === 'chat' && (
            <ChatPanel
              matchId={MATCH_ID}
              messages={chatMessages}
              user={user}
              onOpenAuth={() => setAuthOpen(true)}
            />
          )}
          {tab === 'ask' && <AskPanel matchId={MATCH_ID} serverStatus={serverStatus} />}
          {tab === 'scorecard' && (
            <ScorecardPanel
              analytics={analytics}
              connectionState={connectionState}
              onRefresh={refreshAnalytics}
            />
          )}
        </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      {page === 'live' && (
      <nav
        aria-label="Match sections"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[#64B37C]/50 bg-[#FFFFFF]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-1 py-3 text-xs font-bold transition cursor-pointer ${
                  active ? 'text-[#457A4C]' : 'text-[#64B37C]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLogin={login}
        onSignup={signup}
      />
    </div>
  );
}

export default App;
