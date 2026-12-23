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
} from '../types';

const CACHE_KEY_PREFIX = 'krikbuzz_offline_v1_';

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
    localStorage.setItem(
      CACHE_KEY_PREFIX + matchId,
      JSON.stringify({
        ...cache,
        balls: cache.balls.slice(-120), // keep latest 120 balls for offline viewing
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function useLiveMatch(matchId: string, wicketAlertsEnabled: boolean) {
  const cached = readCache(matchId);

  const [scoreboard, setScoreboard] = useState<ScoreboardSnapshot | null>(
    cached?.scoreboard || null
  );
  const [balls, setBalls] = useState<BallRecord[]>(cached?.balls || []);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [analytics, setAnalytics] = useState<MatchAnalytics | null>(cached?.analytics || null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [wicketBanner, setWicketBanner] = useState<string | null>(null);

  const lastSeqRef = useRef<number>(cached?.lastSeq || 0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const alertsRef = useRef(wicketAlertsEnabled);
  alertsRef.current = wicketAlertsEnabled;

  const refreshAnalytics = useCallback(async () => {
    try {
      const data = await api.getAnalytics(matchId);
      setAnalytics(data);
      writeCache(matchId, {
        scoreboard: data.snapshot,
        balls,
        analytics: data,
        lastSeq: lastSeqRef.current,
      });
    } catch {
      // ignore when offline
    }
  }, [matchId, balls]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const data = await api.getLeaderboard(matchId);
      setLeaderboard(data.leaderboard);
    } catch {
      // ignore when offline
    }
  }, [matchId]);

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

  // Load initial chat & leaderboard via REST
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [chatRes, lbRes, analyticsRes] = await Promise.all([
          api.getChat(matchId),
          api.getLeaderboard(matchId),
          api.getAnalytics(matchId),
        ]);
        if (!active) return;
        setChatMessages(chatRes.messages);
        setLeaderboard(lbRes.leaderboard);
        setAnalytics(analyticsRes);
        setScoreboard(analyticsRes.snapshot);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (!cached?.scoreboard) {
          setError((err as Error).message || 'Unable to load match data');
        }
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  // WebSocket connection with automatic reconnect and seq catch-up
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
          setScoreboard(snap);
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
          setBalls((prev) => {
            if (prev.some((b) => b.seq === ball.seq)) return prev;
            const next = [...prev, ball].sort((a, b) => a.seq - b.seq);
            return next.slice(-150);
          });
          if (msg.scoreboard) {
            const snap = msg.scoreboard as ScoreboardSnapshot;
            setScoreboard(snap);
            writeCache(matchId, {
              scoreboard: snap,
              balls: [],
              analytics: null,
              lastSeq: lastSeqRef.current,
            });
          }
          if (ball.isWicket) {
            notifyWicket(ball);
          }
          return;
        }

        if (msg.type === 'commentary') {
          const seq = msg.seq as number;
          const commentary = msg.commentary as string;
          setBalls((prev) =>
            prev.map((b) => (b.seq === seq ? { ...b, commentary } : b))
          );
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
            return { ...prev, inningsSummaries: [...filtered, summary].sort((a, b) => a.innings - b.innings) };
          });
          return;
        }

        if (msg.type === 'match_reset') {
          const snap = msg.scoreboard as ScoreboardSnapshot;
          setScoreboard(snap);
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
      if (wsRef.current) wsRef.current.close();
    };
  }, [matchId, notifyWicket]);

  // Persist offline snapshot whenever scoreboard or balls update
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

  return {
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
  };
}

