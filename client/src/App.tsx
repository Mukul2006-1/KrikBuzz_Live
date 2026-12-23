import { useState } from 'react';
import {
  MessageCircle,
  Radio,
  Sparkles,
  TableProperties,
  Trophy,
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

type Tab = 'feed' | 'predict' | 'chat' | 'ask' | 'scorecard';

const MATCH_ID = 'demo';

export function App() {
  const { user, login, signup, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('feed');
  const [authOpen, setAuthOpen] = useState(false);
  const [wicketAlerts, setWicketAlerts] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const {
    scoreboard,
    balls,
    chatMessages,
    leaderboard,
    analytics,
    connectionState,
    error,
    wicketBanner,
    refreshAnalytics,
    refreshLeaderboard,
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

  const handleSimulate = async () => {
    if (!user || user.role !== 'admin') return;
    setSimulating(true);
    try {
      await api.simulateBall(MATCH_ID);
    } catch {
      // handled gracefully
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
        onSimulate={handleSimulate}
        simulating={simulating}
      />

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-5">
        {error && !scoreboard && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* Desktop Split Layout */}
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
              <AskPanel matchId={MATCH_ID} />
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
          </div>
        </div>

        {/* Mobile Tabbed View */}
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
          {tab === 'ask' && <AskPanel matchId={MATCH_ID} />}
          {tab === 'scorecard' && (
            <ScorecardPanel
              analytics={analytics}
              connectionState={connectionState}
              onRefresh={refreshAnalytics}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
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
                className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-bold transition cursor-pointer ${
                  active ? 'text-[#457A4C]' : 'text-[#64B37C]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
