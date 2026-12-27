import type pg from 'pg';
import { getPool } from './db.js';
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

export async function placePrediction(params: {
  matchId: string;
  userId: string;
  innings: number;
  over: number; // 1-indexed over number
  bucket: PredictionBucket;
}): Promise<
  { ok: true; prediction: PredictionRecord } | { ok: false; status: number; error: string }
> {
  const { matchId, userId, innings, over, bucket } = params;
  const pool = getPool();

  if (!isValidBucket(bucket)) {
    return { ok: false, status: 400, error: 'bucket must be one of "0-5", "6-10", "11+"' };
  }
  if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
    return { ok: false, status: 400, error: 'innings must be 1 or 2' };
  }
  if (!Number.isInteger(over) || over < 1) {
    return { ok: false, status: 400, error: 'over must be a positive integer (1-indexed)' };
  }

  const matchRes = await pool.query<{
    id: string;
    overs_limit: number;
    cycle: number;
    status: string;
  }>('SELECT id, overs_limit, cycle, status FROM matches WHERE id = $1', [matchId]);
  const match = matchRes.rows[0];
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
  const ballRes = await pool.query(
    `SELECT 1 FROM balls
     WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_num = $4
     LIMIT 1`,
    [matchId, match.cycle, innings, overNumZeroIndexed]
  );

  if (ballRes.rowCount && ballRes.rowCount > 0) {
    return {
      ok: false,
      status: 409,
      error: `Predictions are locked for innings ${innings} over ${over} (over has already started)`,
    };
  }

  // Check if user already predicted this over
  const predCheck = await pool.query(
    `SELECT id FROM predictions
     WHERE match_id = $1 AND user_id = $2 AND cycle = $3 AND innings = $4 AND over_num = $5`,
    [matchId, userId, match.cycle, innings, over]
  );

  if (predCheck.rowCount && predCheck.rowCount > 0) {
    return {
      ok: false,
      status: 409,
      error: `You already submitted a prediction for innings ${innings} over ${over}`,
    };
  }

  const insertRes = await pool.query<{ id: number; created_at: Date }>(
    `INSERT INTO predictions (match_id, user_id, cycle, innings, over_num, bucket)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, created_at`,
    [matchId, userId, match.cycle, innings, over, bucket]
  );
  const inserted = insertRes.rows[0];

  const userRes = await pool.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [
    userId,
  ]);

  return {
    ok: true,
    prediction: {
      id: Number(inserted.id),
      matchId,
      userId,
      userName: userRes.rows[0]?.name || 'Fan',
      cycle: match.cycle,
      innings,
      over,
      bucket,
      actualRuns: null,
      pointsAwarded: null,
      createdAt: new Date(inserted.created_at).toISOString(),
    },
  };
}

/**
 * Scores all unscored predictions for a completed over inside an active transaction.
 */
export async function scoreCompletedOverPredictions(
  client: pg.PoolClient,
  matchId: string,
  cycle: number,
  innings: number,
  overOneIndexed: number,
  actualRuns: number
): Promise<boolean> {
  const { rows } = await client.query<{ id: number; bucket: PredictionBucket }>(
    `SELECT id, bucket FROM predictions
     WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_num = $4 AND points_awarded IS NULL`,
    [matchId, cycle, innings, overOneIndexed]
  );

  if (rows.length === 0) return false;

  for (const row of rows) {
    const pts = scorePrediction(row.bucket, actualRuns);
    await client.query(
      'UPDATE predictions SET actual_runs = $1, points_awarded = $2 WHERE id = $3',
      [actualRuns, pts, row.id]
    );
  }
  return true;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const { rows } = await getPool().query<{
    user_id: string;
    name: string;
    points: string;
    exact_hits: string;
    adjacent_hits: string;
    predictions: string;
  }>(
    `
      SELECT
        u.id AS user_id,
        u.name AS name,
        COALESCE(SUM(CASE WHEN p.points_awarded IS NOT NULL THEN p.points_awarded ELSE 0 END), 0) AS points,
        COALESCE(SUM(CASE WHEN p.points_awarded = 10 THEN 1 ELSE 0 END), 0) AS exact_hits,
        COALESCE(SUM(CASE WHEN p.points_awarded = 3 THEN 1 ELSE 0 END), 0) AS adjacent_hits,
        COUNT(p.id) AS predictions
      FROM predictions p
      JOIN users u ON u.id = p.user_id
      WHERE p.match_id = $1
      GROUP BY u.id, u.name
      ORDER BY points DESC, exact_hits DESC, adjacent_hits DESC, u.name ASC
      LIMIT 50
    `,
    [matchId]
  );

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

export async function getUserPredictions(
  matchId: string,
  userId: string
): Promise<PredictionRecord[]> {
  const pool = getPool();
  const matchRes = await pool.query<{ cycle: number }>('SELECT cycle FROM matches WHERE id = $1', [
    matchId,
  ]);
  const match = matchRes.rows[0];
  if (!match) return [];

  const { rows } = await pool.query<{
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
    created_at: Date;
  }>(
    `
      SELECT p.id, p.match_id, p.user_id, u.name AS user_name, p.cycle, p.innings, p.over_num,
             p.bucket, p.actual_runs, p.points_awarded, p.created_at
      FROM predictions p
      JOIN users u ON u.id = p.user_id
      WHERE p.match_id = $1 AND p.user_id = $2 AND p.cycle = $3
      ORDER BY p.innings ASC, p.over_num ASC
    `,
    [matchId, userId, match.cycle]
  );

  return rows.map((r) => ({
    id: Number(r.id),
    matchId: r.match_id,
    userId: r.user_id,
    userName: r.user_name,
    cycle: r.cycle,
    innings: r.innings,
    over: r.over_num,
    bucket: r.bucket,
    actualRuns: r.actual_runs,
    pointsAwarded: r.points_awarded,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}
