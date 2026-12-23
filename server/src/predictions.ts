import { getDb } from './db.js';
import type { LeaderboardEntry, PredictionBucket, PredictionRecord } from './types.js';

export const VALID_BUCKETS: PredictionBucket[] = ['0-5', '6-10', '11+'];

export function isValidBucket(value: unknown): value is PredictionBucket {
  return typeof value === 'string' && (VALID_BUCKETS as string[]).includes(value);
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): number {
  const actual = bucketForRuns(actualRuns);
  if (predicted === actual) return 10;

  const predIdx = VALID_BUCKETS.indexOf(predicted);
  const actIdx = VALID_BUCKETS.indexOf(actual);
  if (Math.abs(predIdx - actIdx) === 1) return 3;

  return 0;
}

export function placePrediction(params: {
  matchId: string;
  userId: string;
  innings: number;
  over: number; // 1-indexed over number
  bucket: PredictionBucket;
}): { ok: true; prediction: PredictionRecord } | { ok: false; status: number; error: string } {
  const { matchId, userId, innings, over, bucket } = params;
  const db = getDb();

  if (!isValidBucket(bucket)) {
    return { ok: false, status: 400, error: 'bucket must be one of "0-5", "6-10", "11+"' };
  }
  if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
    return { ok: false, status: 400, error: 'innings must be 1 or 2' };
  }
  if (!Number.isInteger(over) || over < 1) {
    return { ok: false, status: 400, error: 'over must be a positive integer (1-indexed)' };
  }

  const match = db
    .prepare('SELECT id, overs_limit, cycle, status FROM matches WHERE id = ?')
    .get(matchId) as { id: string; overs_limit: number; cycle: number; status: string } | undefined;
  if (!match) {
    return { ok: false, status: 404, error: 'Match not found' };
  }
  if (over > match.overs_limit) {
    return { ok: false, status: 400, error: `over must be between 1 and ${match.overs_limit}` };
  }
  if (match.status === 'completed') {
    return { ok: false, status: 409, error: 'Match is already completed' };
  }

  // Check if this over has already started in the current cycle
  const overNumZeroIndexed = over - 1;
  const existingBall = db
    .prepare(
      'SELECT 1 as found FROM balls WHERE match_id = ? AND cycle = ? AND innings = ? AND over_num = ? LIMIT 1'
    )
    .get(matchId, match.cycle, innings, overNumZeroIndexed) as { found: number } | undefined;

  if (existingBall) {
    return {
      ok: false,
      status: 409,
      error: `Predictions are locked for innings ${innings} over ${over} (over has already started)`,
    };
  }

  // Check if user already predicted this over
  const existingPred = db
    .prepare(
      'SELECT id FROM predictions WHERE match_id = ? AND user_id = ? AND cycle = ? AND innings = ? AND over_num = ?'
    )
    .get(matchId, userId, match.cycle, innings, over) as { id: number } | undefined;

  if (existingPred) {
    return {
      ok: false,
      status: 409,
      error: `You already submitted a prediction for innings ${innings} over ${over}`,
    };
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO predictions (match_id, user_id, cycle, innings, over_num, bucket, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(matchId, userId, match.cycle, innings, over, bucket, now);

  const user = db.prepare('SELECT name FROM users WHERE id = ?').get(userId) as
    | { name: string }
    | undefined;

  return {
    ok: true,
    prediction: {
      id: Number(result.lastInsertRowid),
      matchId,
      userId,
      userName: user?.name || 'Fan',
      cycle: match.cycle,
      innings,
      over,
      bucket,
      actualRuns: null,
      pointsAwarded: null,
      createdAt: now,
    },
  };
}

/**
 * Scores all unscored predictions for a completed over inside an active transaction.
 * Returns true if any predictions were scored.
 */
export function scoreCompletedOverPredictions(
  matchId: string,
  cycle: number,
  innings: number,
  overOneIndexed: number,
  actualRuns: number
): boolean {
  const db = getDb();
  const pending = db
    .prepare(`
      SELECT id, bucket FROM predictions
      WHERE match_id = ? AND cycle = ? AND innings = ? AND over_num = ? AND points_awarded IS NULL
    `)
    .all(matchId, cycle, innings, overOneIndexed) as { id: number; bucket: PredictionBucket }[];

  if (pending.length === 0) return false;

  const update = db.prepare(
    'UPDATE predictions SET actual_runs = ?, points_awarded = ? WHERE id = ?'
  );
  for (const row of pending) {
    const pts = scorePrediction(row.bucket, actualRuns);
    update.run(actualRuns, pts, row.id);
  }
  return true;
}

export function getLeaderboard(matchId: string): LeaderboardEntry[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        u.id as user_id,
        u.name as name,
        COALESCE(SUM(CASE WHEN p.points_awarded IS NOT NULL THEN p.points_awarded ELSE 0 END), 0) as points,
        COALESCE(SUM(CASE WHEN p.points_awarded = 10 THEN 1 ELSE 0 END), 0) as exact_hits,
        COALESCE(SUM(CASE WHEN p.points_awarded = 3 THEN 1 ELSE 0 END), 0) as adjacent_hits,
        COUNT(p.id) as predictions
      FROM predictions p
      JOIN users u ON u.id = p.user_id
      WHERE p.match_id = ?
      GROUP BY u.id, u.name
      ORDER BY points DESC, exact_hits DESC, adjacent_hits DESC, u.name ASC
      LIMIT 50
    `)
    .all(matchId) as {
    user_id: string;
    name: string;
    points: number;
    exact_hits: number;
    adjacent_hits: number;
    predictions: number;
  }[];

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    name: row.name,
    points: Number(row.points),
    exactHits: Number(row.exact_hits),
    adjacentHits: Number(row.adjacent_hits),
    predictions: Number(row.predictions),
  }));
}

export function getUserPredictions(matchId: string, userId: string): PredictionRecord[] {
  const db = getDb();
  const match = db.prepare('SELECT cycle FROM matches WHERE id = ?').get(matchId) as
    | { cycle: number }
    | undefined;
  if (!match) return [];

  const rows = db
    .prepare(`
      SELECT p.id, p.match_id, p.user_id, u.name as user_name, p.cycle, p.innings, p.over_num,
             p.bucket, p.actual_runs, p.points_awarded, p.created_at
      FROM predictions p
      JOIN users u ON u.id = p.user_id
      WHERE p.match_id = ? AND p.user_id = ? AND p.cycle = ?
      ORDER BY p.innings ASC, p.over_num ASC
    `)
    .all(matchId, userId, match.cycle) as Array<{
    id: number;
    match_id: string;
    user_id: string;
    user_name: string;
    cycle: number;
    innings: number;
    over_num: number;
    bucket: PredictionBucket;
    actual_runs: number | null;
    points_awarded: number | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    matchId: r.match_id,
    userId: r.user_id,
    userName: r.user_name,
    cycle: r.cycle,
    innings: r.innings,
    over: r.over_num,
    bucket: r.bucket,
    actualRuns: r.actual_runs,
    pointsAwarded: r.points_awarded,
    createdAt: r.created_at,
  }));
}

