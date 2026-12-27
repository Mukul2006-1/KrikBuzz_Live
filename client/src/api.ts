import type {
  BallRecord,
  ChatMessage,
  LeaderboardEntry,
  MatchAnalytics,
  PredictionBucket,
  PredictionRecord,
  ScoreboardSnapshot,
  ServerStatus,
  User,
} from './types';

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: Record<string, unknown>
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    // non-json response
  }

  if (!res.ok) {
    throw new ApiError(
      (typeof json.error === 'string' && json.error) || `Request failed (${res.status})`,
      res.status,
      json
    );
  }
  return json as T;
}

export const api = {
  getStatus: () => request<ServerStatus>('/api/status'),
  signup: (email: string, password: string, name: string) =>
    request<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getMatches: () => request<{ matches: ScoreboardSnapshot[] }>('/api/matches'),
  getBallsSince: (matchId: string, since = 0) =>
    request<{ balls: BallRecord[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`),
  getAnalytics: (matchId: string) =>
    request<MatchAnalytics>(`/api/matches/${encodeURIComponent(matchId)}/analytics`),
  getLeaderboard: (matchId: string) =>
    request<{ leaderboard: LeaderboardEntry[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/leaderboard`
    ),
  getMyPredictions: (matchId: string) =>
    request<{ predictions: PredictionRecord[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions/me`
    ),
  placePrediction: (matchId: string, innings: number, over: number, bucket: PredictionBucket) =>
    request<{ prediction: PredictionRecord }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions`,
      {
        method: 'POST',
        body: JSON.stringify({ innings, over, bucket }),
      }
    ),
  getChat: (matchId: string) =>
    request<{ messages: ChatMessage[] }>(`/api/matches/${encodeURIComponent(matchId)}/chat`),
  sendChat: (matchId: string, text: string) =>
    request<{ message: ChatMessage; remainingInWindow: number }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      }
    ),
  askMatch: (matchId: string, question: string) =>
    request<{ answer: string; grounded: boolean }>(
      `/api/matches/${encodeURIComponent(matchId)}/ask`,
      {
        method: 'POST',
        body: JSON.stringify({ question }),
      }
    ),
  simulateBall: (matchId: string, payload: Record<string, unknown> = {}) =>
    request<{ ball: BallRecord; scoreboard: ScoreboardSnapshot }>(
      `/api/matches/${encodeURIComponent(matchId)}/simulate`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};

