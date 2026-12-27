import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../api';
import type {
  BallRecord,
  ChatMessage,
  ConnectionState,
  InningsSummary,
  LeaderboardEntry,
  MatchAnalytics,
  ScoreboardSnapshot,
  ServerStatus,
} from '../types';

const CACHE_KEY_PREFIX = 'krikbuzz_offline_v2_';

interface OfflineCache {
  scoreboard: ScoreboardSnapshot | null;
  balls: BallRecord[];
  analytics: MatchAnalytics | null;
  lastSeq: number;
}

function readCache(matchId: string): OfflineCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY_PREFIX + matchId);
    return raw ? (JSON.parse(raw) as OfflineCache) : null;
  } catch {
    return null;
  }
}

function writeCache(matchId: string, cache: OfflineCache): void {
  try {
    const cycle = cache.scoreboard?.cycle;
    const cycleBalls = cycle ? cache.balls.filter((b) => b.cycle === cycle) : cache.balls;
    localStorage.setItem(
      CACHE_KEY_PREFIX + matchId,
      JSON.stringify({
        scoreboard: cache.scoreboard,
        balls: cycleBalls.slice(-120),
        analytics: cache.analytics,
        lastSeq: cache.lastSeq,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function useLiveMatch(matchId: string, wicketAlertsEnabled: boolean) {
  const cached = readCache(matchId);
  const initialCycle = cached?.scoreboard?.cycle;
  const initialBalls =
    cached?.balls && initialCycle
      ? cached.balls.filter((b) => b.cycle === initialCycle)
      : cached?.balls || [];

  const [scoreboard, setScoreboard] = useState<ScoreboardSnapshot | null>(
    cached?.scoreboard || null
  );
  const [balls, setBalls] = useState<BallRecord[]>(initialBalls);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [analytics, setAnalytics] = useState<MatchAnalytics | null>(cached?.analytics || null);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [wicketBanner, setWicketBanner] = useState<string | null>(null);
  const [reconnectTick, setReconnectTick] = useState(0);

  const lastSeqRef = useRef<number>(cached?.lastSeq || 0);
  const activeCycleRef = useRef<number | null>(initialCycle ?? null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const analyticsRefreshTimerRef = useRef<number | null>(null);
  const alertsRef = useRef(wicketAlertsEnabled);
  alertsRef.current = wicketAlertsEnabled;

  const refreshAnalytics = useCallback(async () => {
    try {
      const data = await api.getAnalytics(matchId);
      setAnalytics(data);
    } catch {
      // ignore when offline
    }
  }, [matchId]);

  const scheduleAnalyticsRefresh = useCallback(() => {
    if (analyticsRefreshTimerRef.current) return;
    analyticsRefreshTimerRef.current = window.setTimeout(() => {
      analyticsRefreshTimerRef.current = null;
      void refreshAnalytics();
    }, 350);
  }, [refreshAnalytics]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const data = await api.getLeaderboard(matchId);
      setLeaderboard(data.leaderboard);
    } catch {
      // ignore when offline
    }
  }, [matchId]);

  const applySnapshot = useCallback(
    (snap: ScoreboardSnapshot) => {
      const prevCycle = activeCycleRef.current;
      activeCycleRef.current = snap.cycle;
      setScoreboard(snap);

      // If client cached lastSeq is ahead of server DB (e.g. DB reset/re-seeded), reset cursor and reload current cycle balls
      const dbWasReset = lastSeqRef.current > snap.lastSeq;
      if (dbWasReset) {
        lastSeqRef.current = snap.lastSeq;
        setBalls([]);
        void api
          .getBallsSince(matchId, 0)
          .then((res) => {
            setBalls(res.balls.filter((b) => b.cycle === snap.cycle).slice(-150));
          })
          .catch(() => {});
        return;
      }

      // Clear old-cycle commentary immediately when match cycle advances
      if (prevCycle !== null && snap.cycle !== prevCycle) {
        setBalls([]);
        setAnalytics(null);
      } else {
        setBalls((prev) => prev.filter((b) => b.cycle === snap.cycle));
      }
    },
    [matchId]
  );

  const notifyWicket = useCallback((ball: BallRecord) => {
    const text = `WICKET! ${ball.dismissedBatter || ball.batter} (${ball.wicketType || 'out'}) b ${ball.bowler} — ${ball.displayOver}`;
    setWicketBanner(text);
    window.setTimeout(() => {
      setWicketBanner((prev) => (prev === text ? null : prev));
    }, 5000);

    if (
      alertsRef.current &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification('Krikbuzz Live — Wicket!', {
          body: text,
          icon: '/icon.svg',
        });
      } catch {
        // ignore notification errors on unsupported browsers
      }
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      const [chatRes, lbRes, analyticsRes, statusRes] = await Promise.all([
        api.getChat(matchId),
        api.getLeaderboard(matchId),
        api.getAnalytics(matchId),
        api.getStatus().catch(() => null),
      ]);
      setChatMessages(chatRes.messages);
      setLeaderboard(lbRes.leaderboard);
      setAnalytics(analyticsRes);
      applySnapshot(analyticsRes.snapshot);
      if (statusRes) setServerStatus(statusRes);
      // Guarantee current-cycle commentary loads even if WS catch-up cursor was stale
      if (analyticsRes.snapshot.lastSeq > 0) {
        api
          .getBallsSince(matchId, 0)
          .then((res) => {
            const cycleBalls = res.balls
              .filter((b) => b.cycle === analyticsRes.snapshot.cycle)
              .slice(-150);
            if (cycleBalls.length > 0) {
              setBalls(cycleBalls);
              const maxSeq = cycleBalls[cycleBalls.length - 1].seq;
              if (maxSeq > lastSeqRef.current || lastSeqRef.current > analyticsRes.snapshot.lastSeq) {
                lastSeqRef.current = maxSeq;
              }
            }
          })
          .catch(() => {});
      }
      setError(null);
    } catch (err) {
      if (!scoreboard) {
        setError((err as Error).message || 'Unable to reach Krikbuzz server');
      }
    }
  }, [matchId, applySnapshot, scoreboard]);

  useEffect(() => {
    void loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId, reconnectTick]);

  // WebSocket connection with automatic reconnect, seq catch-up, and cycle isolation
  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const since = lastSeqRef.current;
      const wsUrl = `${proto}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;

      setConnectionState(since > 0 ? 'catching_up' : 'connecting');
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttemptsRef.current = 0;
        setError(null);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data as string) as Record<string, unknown>;
        } catch {
          return;
        }

        if (msg.type === 'snapshot') {
          const snap = msg.scoreboard as ScoreboardSnapshot;
          applySnapshot(snap);
          return;
        }

        if (msg.type === 'caught_up') {
          setConnectionState('live');
          if (typeof msg.lastSeq === 'number' && msg.lastSeq > lastSeqRef.current) {
            lastSeqRef.current = msg.lastSeq;
          }
          return;
        }

        if (msg.type === 'ball') {
          const ball = msg.ball as BallRecord;
          if (typeof ball.seq === 'number' && ball.seq > lastSeqRef.current) {
            lastSeqRef.current = ball.seq;
          }

          if (msg.scoreboard) {
            const snap = msg.scoreboard as ScoreboardSnapshot;
            applySnapshot(snap);
          }

          // Strict cycle isolation: never display previous-match commentary in the current match
          const currentCycle = activeCycleRef.current;
          if (currentCycle === null || ball.cycle === currentCycle) {
            setBalls((prev) => {
              const filtered = currentCycle !== null ? prev.filter((b) => b.cycle === currentCycle) : prev;
              if (filtered.some((b) => b.seq === ball.seq)) return filtered;
              const next = [...filtered, ball].sort((a, b) => a.seq - b.seq);
              return next.slice(-150);
            });
          }

          scheduleAnalyticsRefresh();

          if (ball.isWicket) {
            notifyWicket(ball);
          }
          return;
        }

        if (msg.type === 'commentary') {
          const seq = msg.seq as number;
          const commentary = msg.commentary as string;
          setBalls((prev) => prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)));
          return;
        }

        if (msg.type === 'chat') {
          const chatMsg = msg.message as ChatMessage;
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === chatMsg.id)) return prev;
            return [...prev, chatMsg].slice(-80);
          });
          return;
        }

        if (msg.type === 'leaderboard') {
          const lb = msg.leaderboard as LeaderboardEntry[];
          setLeaderboard(lb);
          return;
        }

        if (msg.type === 'innings_summary') {
          const summary = msg.summary as InningsSummary;
          setScoreboard((prev) => {
            if (!prev) return prev;
            const filtered = prev.inningsSummaries.filter((s) => s.innings !== summary.innings);
            return {
              ...prev,
              inningsSummaries: [...filtered, summary].sort((a, b) => a.innings - b.innings),
            };
          });
          return;
        }

        if (msg.type === 'match_reset') {
          const snap = msg.scoreboard as ScoreboardSnapshot;
          applySnapshot(snap);
          setBalls([]);
          setAnalytics(null);
          scheduleAnalyticsRefresh();
          return;
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnectionState('offline');
        const delay = Math.min(5000, 600 * Math.pow(1.5, reconnectAttemptsRef.current));
        reconnectAttemptsRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    const handleOnline = () => {
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        connect();
      }
    };
    const handleOffline = () => setConnectionState('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (analyticsRefreshTimerRef.current) clearTimeout(analyticsRefreshTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [matchId, notifyWicket, applySnapshot, scheduleAnalyticsRefresh, reconnectTick]);

  // Single authoritative offline cache writer (NEVER wipes balls or analytics)
  useEffect(() => {
    if (scoreboard) {
      writeCache(matchId, {
        scoreboard,
        balls,
        analytics,
        lastSeq: lastSeqRef.current,
      });
    }
  }, [matchId, scoreboard, balls, analytics]);

  const retry = useCallback(() => {
    setError(null);
    setReconnectTick((n) => n + 1);
  }, []);

  // Always expose cycle-clean balls to the UI
  const visibleBalls = scoreboard ? balls.filter((b) => b.cycle === scoreboard.cycle) : balls;

  return {
    scoreboard,
    balls: visibleBalls,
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
  };
}
