export type Role = 'fan' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt?: string;
}

export interface ServerStatus {
  status: string;
  db: string;
  aiProvider: 'gemini' | 'groq' | 'openrouter' | 'fallback';
  aiModel: string | null;
  redisEnabled: boolean;
  simulatorEnabled: boolean;
}

export interface BallRecord {
  id: number;
  matchId: string;
  seq: number;
  cycle: number;
  innings: number;
  over: number;
  ballInOver: number;
  displayOver: string;
  isLegal: boolean;
  batter: string;
  bowler: string;
  runsBatter: number;
  extras: number;
  extraType: 'wide' | 'no-ball' | 'bye' | 'leg-bye' | null;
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
  currentOverNumber: number;
  nextPredictableOver: { innings: number; over: number };
  lastSeq: number;
  lastSixBalls: BallRecord[];
  currentBatters: BatterStats[];
  currentBowler: BowlerStats | null;
  inningsSummaries: InningsSummary[];
  updatedAt: string;
}

export interface MatchAnalytics {
  snapshot: ScoreboardSnapshot;
  totalBallsRecorded: number;
  totalFours: number;
  totalSixes: number;
  totalWickets: number;
  totalExtras: number;
  innings1: {
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    oversString: string;
    runRate: number;
    batters: BatterStats[];
    bowlers: BowlerStats[];
  };
  innings2: {
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    oversString: string;
    runRate: number;
    batters: BatterStats[];
    bowlers: BowlerStats[];
  };
  topScorers: BatterStats[];
  topBowlers: BowlerStats[];
}

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface PredictionRecord {
  id: number;
  matchId: string;
  userId: string;
  userName: string;
  cycle: number;
  innings: number;
  over: number;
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

export type ConnectionState = 'connecting' | 'live' | 'catching_up' | 'offline';
