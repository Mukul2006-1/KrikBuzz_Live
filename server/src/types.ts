export type Role = 'fan' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

export type ExtraType = 'wide' | 'no-ball' | 'bye' | 'leg-bye' | null;

export interface BallRecord {
  id: number;
  matchId: string;
  seq: number;
  cycle: number;
  innings: number;
  over: number; // 0-indexed integer over
  ballInOver: number; // legal ball count within the over (1..6) or 0 before first legal ball
  displayOver: string; // e.g., "0.1", "1.4", "2.0"
  isLegal: boolean;
  batter: string;
  bowler: string;
  runsBatter: number;
  extras: number;
  extraType: ExtraType;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  commentary: string | null;
  createdAt: string;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  onStrike?: boolean;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  runs: number;
  wickets: number;
  economy: number;
}

export interface OverSummary {
  innings: number;
  over: number; // 1-indexed over number
  runs: number;
  wickets: number;
  legalBalls: number;
  completed: boolean;
  balls: string[];
}

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  highlights: string[];
  generatedAt: string;
}

export interface ScoreboardSnapshot {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  oversLimit: number;
  status: 'live' | 'completed';
  cycle: number;
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
  striker: string | null;
  nonStriker: string | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRuns: number | null;
  ballsRemaining: number | null;
  requiredRunRate: number | null;
  currentOverNumber: number; // 1-indexed over currently in progress (or next to start)
  nextPredictableOver: { innings: number; over: number };
  lastSeq: number;
  lastSixBalls: BallRecord[];
  currentBatters: BatterStats[];
  currentBowler: BowlerStats | null;
  inningsSummaries: InningsSummary[];
  updatedAt: string;
}

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface PredictionRecord {
  id: number;
  matchId: string;
  userId: string;
  userName: string;
  cycle: number;
  innings: number;
  over: number; // 1-indexed over number
  bucket: PredictionBucket;
  actualRuns: number | null;
  pointsAwarded: number | null;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  predictions: number;
}

export interface ChatMessage {
  id: number;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export type BusEvent =
  | { type: 'ball'; matchId: string; seq: number; ball: BallRecord; scoreboard: ScoreboardSnapshot }
  | { type: 'commentary'; matchId: string; seq: number; commentary: string }
  | { type: 'chat'; matchId: string; message: ChatMessage }
  | { type: 'leaderboard'; matchId: string; leaderboard: LeaderboardEntry[] }
  | { type: 'innings_summary'; matchId: string; summary: InningsSummary }
  | { type: 'match_reset'; matchId: string; scoreboard: ScoreboardSnapshot };
