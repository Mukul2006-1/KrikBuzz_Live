import { getDb } from './db.js';
import { scoreCompletedOverPredictions } from './predictions.js';
import type {
  BallRecord,
  BatterStats,
  BowlerStats,
  ExtraType,
  InningsSummary,
  OverSummary,
  ScoreboardSnapshot,
} from './types.js';

export const TEAM_ROSTERS: Record<string, { batters: string[]; bowlers: string[] }> = {
  'Mumbai Mavericks': {
    batters: [
      'Rohit Sharma',
      'Ishan Kishan',
      'Suryakumar Yadav',
      'Tilak Varma',
      'Hardik Pandya',
      'Tim David',
      'Nehal Wadhera',
      'Piyush Chawla',
      'Jasprit Bumrah',
      'Gerald Coetzee',
      'Akash Madhwal',
    ],
    bowlers: ['Jasprit Bumrah', 'Hardik Pandya', 'Gerald Coetzee', 'Piyush Chawla', 'Akash Madhwal'],
  },
  'Bengaluru Blazers': {
    batters: [
      'Virat Kohli',
      'Faf du Plessis',
      'Rajat Patidar',
      'Glenn Maxwell',
      'Cameron Green',
      'Dinesh Karthik',
      'Mahipal Lomror',
      'Karn Sharma',
      'Mohammed Siraj',
      'Lockie Ferguson',
      'Yash Dayal',
    ],
    bowlers: ['Mohammed Siraj', 'Lockie Ferguson', 'Yash Dayal', 'Glenn Maxwell', 'Karn Sharma'],
  },
};

export interface BallRow {
  id: number;
  match_id: string;
  seq: number;
  cycle: number;
  innings: number;
  over_num: number;
  ball_in_over: number;
  is_legal: number;
  batter: string;
  bowler: string;
  runs_batter: number;
  extras: number;
  extra_type: ExtraType;
  total_runs: number;
  is_wicket: number;
  wicket_type: string | null;
  dismissed_batter: string | null;
  commentary: string | null;
  created_at: string;
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${completedOvers}.${balls}`;
}

export function calcRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Math.round((runs / (legalBalls / 6)) * 100) / 100;
}

export function rowToBall(row: BallRow): BallRecord {
  return {
    id: row.id,
    matchId: row.match_id,
    seq: row.seq,
    cycle: row.cycle,
    innings: row.innings,
    over: row.over_num,
    ballInOver: row.ball_in_over,
    displayOver: `${row.over_num}.${row.ball_in_over}`,
    isLegal: row.is_legal === 1,
    batter: row.batter,
    bowler: row.bowler,
    runsBatter: row.runs_batter,
    extras: row.extras,
    extraType: row.extra_type,
    totalRuns: row.total_runs,
    isWicket: row.is_wicket === 1,
    wicketType: row.wicket_type,
    dismissedBatter: row.dismissed_batter,
    commentary: row.commentary,
    createdAt: row.created_at,
  };
}

export interface RecordBallInput {
  batter?: string;
  bowler?: string;
  runsBatter?: number;
  extras?: number;
  extraType?: ExtraType;
  isWicket?: boolean;
  wicketType?: string | null;
  dismissedBatter?: string | null;
}

export interface RecordBallResult {
  ball: BallRecord;
  scoreboard: ScoreboardSnapshot;
  overCompleted: boolean;
  overScoredPredictions: boolean;
  inningsEnded: number | null;
  matchCompleted: boolean;
}

function getRoster(team: string): { batters: string[]; bowlers: string[] } {
  return (
    TEAM_ROSTERS[team] || {
      batters: ['Batter 1', 'Batter 2', 'Batter 3', 'Batter 4', 'Batter 5', 'Batter 6', 'Batter 7', 'Batter 8', 'Batter 9', 'Batter 10', 'Batter 11'],
      bowlers: ['Bowler 1', 'Bowler 2', 'Bowler 3', 'Bowler 4', 'Bowler 5'],
    }
  );
}

function computeStatsFromBalls(balls: BallRecord[]): {
  runs: number;
  wickets: number;
  legalBalls: number;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  overs: OverSummary[];
} {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  const batterMap = new Map<string, BatterStats>();
  const bowlerMap = new Map<string, BowlerStats>();
  const overMap = new Map<string, OverSummary>();

  const getBatter = (name: string): BatterStats => {
    let b = batterMap.get(name);
    if (!b) {
      b = { name, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, isOut: false, dismissal: null };
      batterMap.set(name, b);
    }
    return b;
  };

  const getBowler = (name: string): BowlerStats => {
    let bw = bowlerMap.get(name);
    if (!bw) {
      bw = { name, legalBalls: 0, overs: '0.0', runs: 0, wickets: 0, economy: 0 };
      bowlerMap.set(name, bw);
    }
    return bw;
  };

  for (const ball of balls) {
    runs += ball.totalRuns;
    if (ball.isLegal) legalBalls += 1;
    if (ball.isWicket) wickets += 1;

    const bat = getBatter(ball.batter);
    bat.runs += ball.runsBatter;
    if (ball.extraType !== 'wide') {
      bat.balls += 1;
    }
    if (ball.runsBatter === 4) bat.fours += 1;
    if (ball.runsBatter === 6) bat.sixes += 1;
    if (ball.isWicket) {
      const dismissedName = ball.dismissedBatter || ball.batter;
      const dismissed = getBatter(dismissedName);
      dismissed.isOut = true;
      dismissed.dismissal = `${ball.wicketType || 'out'} b ${ball.bowler}`;
    }

    const bowl = getBowler(ball.bowler);
    if (ball.isLegal) bowl.legalBalls += 1;
    // Byes/leg-byes don't count against bowler runs
    if (ball.extraType !== 'bye' && ball.extraType !== 'leg-bye') {
      bowl.runs += ball.totalRuns;
    }
    if (ball.isWicket && ball.wicketType !== 'run out') {
      bowl.wickets += 1;
    }

    const ovKey = `${ball.innings}-${ball.over}`;
    let ov = overMap.get(ovKey);
    if (!ov) {
      ov = {
        innings: ball.innings,
        over: ball.over + 1,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        completed: false,
        balls: [],
      };
      overMap.set(ovKey, ov);
    }
    ov.runs += ball.totalRuns;
    if (ball.isWicket) ov.wickets += 1;
    if (ball.isLegal) ov.legalBalls += 1;
    if (ov.legalBalls >= 6) ov.completed = true;
    ov.balls.push(formatBallChip(ball));
  }

  for (const b of batterMap.values()) {
    b.strikeRate = b.balls > 0 ? Math.round((b.runs / b.balls) * 1000) / 10 : 0;
  }
  for (const bw of bowlerMap.values()) {
    bw.overs = formatOvers(bw.legalBalls);
    bw.economy = bw.legalBalls > 0 ? Math.round((bw.runs / (bw.legalBalls / 6)) * 100) / 100 : 0;
  }

  return {
    runs,
    wickets,
    legalBalls,
    batters: Array.from(batterMap.values()),
    bowlers: Array.from(bowlerMap.values()),
    overs: Array.from(overMap.values()),
  };
}

export function formatBallChip(ball: BallRecord): string {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'wide') return ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd';
  if (ball.extraType === 'no-ball') return ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb';
  if (ball.extraType === 'bye') return `${ball.totalRuns}B`;
  if (ball.extraType === 'leg-bye') return `${ball.totalRuns}Lb`;
  return String(ball.totalRuns);
}

export function getMatchBallsSince(matchId: string, sinceSeq: number): BallRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC')
    .all(matchId, sinceSeq) as unknown as BallRow[];
  return rows.map(rowToBall);
}

export function getCycleBalls(matchId: string, cycle: number, innings?: number): BallRecord[] {
  const db = getDb();
  const rows = (
    innings !== undefined
      ? db
          .prepare('SELECT * FROM balls WHERE match_id = ? AND cycle = ? AND innings = ? ORDER BY seq ASC')
          .all(matchId, cycle, innings)
      : db
          .prepare('SELECT * FROM balls WHERE match_id = ? AND cycle = ? ORDER BY seq ASC')
          .all(matchId, cycle)
  ) as unknown as BallRow[];
  return rows.map(rowToBall);
}

export function getMatchSnapshot(matchId: string): ScoreboardSnapshot | null {
  const db = getDb();
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as
    | {
        id: string;
        title: string;
        team_a: string;
        team_b: string;
        overs_limit: number;
        status: 'live' | 'completed';
        cycle: number;
        current_innings: number;
        batting_team: string;
        bowling_team: string;
        target: number | null;
        next_seq: number;
        innings_summary_1: string | null;
        innings_summary_2: string | null;
        updated_at: string;
      }
    | undefined;

  if (!match) return null;

  const balls = getCycleBalls(matchId, match.cycle, match.current_innings);
  const stats = computeStatsFromBalls(balls);

  const completedOvers = Math.floor(stats.legalBalls / 6);
  const currentOverNumber = Math.min(match.overs_limit, completedOvers + 1);

  // Determine next over that is still open for predictions (has zero deliveries)
  let nextPredictableOver = { innings: match.current_innings, over: 1 };
  const startedOvers = new Set(balls.map((b) => b.over + 1));
  let found = false;
  for (let ov = 1; ov <= match.overs_limit; ov++) {
    if (!startedOvers.has(ov)) {
      nextPredictableOver = { innings: match.current_innings, over: ov };
      found = true;
      break;
    }
  }
  if (!found && match.current_innings === 1) {
    nextPredictableOver = { innings: 2, over: 1 };
  } else if (!found) {
    nextPredictableOver = { innings: match.current_innings, over: match.overs_limit };
  }

  const maxLegalBalls = match.overs_limit * 6;
  const ballsRemaining =
    match.current_innings === 2 && match.target !== null
      ? Math.max(0, maxLegalBalls - stats.legalBalls)
      : null;
  const requiredRuns =
    match.current_innings === 2 && match.target !== null
      ? Math.max(0, match.target - stats.runs)
      : null;
  const requiredRunRate =
    requiredRuns !== null && ballsRemaining !== null && ballsRemaining > 0
      ? calcRunRate(requiredRuns, ballsRemaining)
      : null;

  const inningsSummaries: InningsSummary[] = [];
  if (match.innings_summary_1) {
    try {
      inningsSummaries.push(JSON.parse(match.innings_summary_1) as InningsSummary);
    } catch {
      // ignore
    }
  }
  if (match.innings_summary_2) {
    try {
      inningsSummaries.push(JSON.parse(match.innings_summary_2) as InningsSummary);
    } catch {
      // ignore
    }
  }

  const activeBatters = stats.batters.filter((b) => !b.isOut).slice(0, 2);
  const currentBowler =
    balls.length > 0
      ? stats.bowlers.find((bw) => bw.name === balls[balls.length - 1].bowler) || null
      : null;

  return {
    id: match.id,
    title: match.title,
    teamA: match.team_a,
    teamB: match.team_b,
    oversLimit: match.overs_limit,
    status: match.status,
    cycle: match.cycle,
    currentInnings: match.current_innings,
    battingTeam: match.batting_team,
    bowlingTeam: match.bowling_team,
    runs: stats.runs,
    wickets: stats.wickets,
    legalBalls: stats.legalBalls,
    overs: formatOvers(stats.legalBalls),
    runRate: calcRunRate(stats.runs, stats.legalBalls),
    target: match.target,
    requiredRuns,
    ballsRemaining,
    requiredRunRate,
    currentOverNumber,
    nextPredictableOver,
    lastSeq: match.next_seq,
    lastSixBalls: balls.slice(-6),
    currentBatters: activeBatters,
    currentBowler,
    inningsSummaries,
    updatedAt: match.updated_at,
  };
}

export function getAllMatches(): ScoreboardSnapshot[] {
  const db = getDb();
  const rows = db.prepare('SELECT id FROM matches ORDER BY id ASC').all() as { id: string }[];
  return rows
    .map((r) => getMatchSnapshot(r.id))
    .filter((m): m is ScoreboardSnapshot => m !== null);
}

export function getMatchAnalytics(matchId: string) {
  const snapshot = getMatchSnapshot(matchId);
  if (!snapshot) return null;

  const allBalls = getCycleBalls(matchId, snapshot.cycle);
  const innings1Balls = allBalls.filter((b) => b.innings === 1);
  const innings2Balls = allBalls.filter((b) => b.innings === 2);

  const inn1Stats = computeStatsFromBalls(innings1Balls);
  const inn2Stats = computeStatsFromBalls(innings2Balls);

  const allStats = computeStatsFromBalls(allBalls);
  const topScorers = [...allStats.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const topBowlers = [...allStats.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  );

  const totalFours = allBalls.filter((b) => b.runsBatter === 4).length;
  const totalSixes = allBalls.filter((b) => b.runsBatter === 6).length;
  const totalWickets = allBalls.filter((b) => b.isWicket).length;
  const totalExtras = allBalls.reduce((sum, b) => sum + b.extras, 0);

  return {
    snapshot,
    totalBallsRecorded: allBalls.length,
    totalFours,
    totalSixes,
    totalWickets,
    totalExtras,
    innings1: {
      battingTeam: snapshot.teamA,
      bowlingTeam: snapshot.teamB,
      ...inn1Stats,
      oversString: formatOvers(inn1Stats.legalBalls),
      runRate: calcRunRate(inn1Stats.runs, inn1Stats.legalBalls),
    },
    innings2: {
      battingTeam: snapshot.teamB,
      bowlingTeam: snapshot.teamA,
      ...inn2Stats,
      oversString: formatOvers(inn2Stats.legalBalls),
      runRate: calcRunRate(inn2Stats.runs, inn2Stats.legalBalls),
    },
    topScorers,
    topBowlers,
    lastBall: allBalls[allBalls.length - 1] || null,
  };
}

/**
 * Atomically records a single delivery, advances match state, scores predictions if an over ends.
 */
export function recordBall(matchId: string, input: RecordBallInput = {}): RecordBallResult {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as
      | {
          id: string;
          team_a: string;
          team_b: string;
          overs_limit: number;
          status: 'live' | 'completed';
          cycle: number;
          current_innings: number;
          batting_team: string;
          bowling_team: string;
          target: number | null;
          next_seq: number;
        }
      | undefined;

    if (!match) {
      throw new Error('Match not found');
    }

    if (match.status === 'completed') {
      throw new Error('Match is completed');
    }

    const existingBalls = getCycleBalls(matchId, match.cycle, match.current_innings);
    const prevStats = computeStatsFromBalls(existingBalls);

    const overNum = Math.floor(prevStats.legalBalls / 6);
    const prevLegalInOver = prevStats.legalBalls % 6;

    const extraType: ExtraType = input.extraType ?? null;
    const isLegal = extraType !== 'wide' && extraType !== 'no-ball';
    const ballInOver = isLegal ? prevLegalInOver + 1 : prevLegalInOver;

    const runsBatter = Math.max(0, Math.min(6, Math.trunc(input.runsBatter ?? 0)));
    const extras =
      input.extras !== undefined
        ? Math.max(0, Math.min(5, Math.trunc(input.extras)))
        : extraType === 'wide' || extraType === 'no-ball'
          ? 1
          : 0;
    const totalRuns = runsBatter + extras;

    const isWicket = Boolean(input.isWicket) && extraType !== 'wide';
    const wicketType = isWicket ? input.wicketType || 'caught' : null;

    const rosterBat = getRoster(match.batting_team);
    const rosterBowl = getRoster(match.bowling_team);

    const activeBatters = prevStats.batters.filter((b) => !b.isOut).map((b) => b.name);
    const nextBatterIdx = Math.min(prevStats.wickets + 1, rosterBat.batters.length - 1);
    const defaultBatter = activeBatters[0] || rosterBat.batters[nextBatterIdx] || 'Batter';
    const defaultBowler = rosterBowl.bowlers[overNum % rosterBowl.bowlers.length] || 'Bowler';

    const batter = input.batter || defaultBatter;
    const bowler = input.bowler || defaultBowler;
    const dismissedBatter = isWicket ? input.dismissedBatter || batter : null;

    const seq = match.next_seq + 1;
    const now = new Date().toISOString();

    const insertRes = db
      .prepare(`
        INSERT INTO balls (
          match_id, seq, cycle, innings, over_num, ball_in_over, is_legal,
          batter, bowler, runs_batter, extras, extra_type, total_runs,
          is_wicket, wicket_type, dismissed_batter, commentary, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `)
      .run(
        matchId,
        seq,
        match.cycle,
        match.current_innings,
        overNum,
        ballInOver,
        isLegal ? 1 : 0,
        batter,
        bowler,
        runsBatter,
        extras,
        extraType,
        totalRuns,
        isWicket ? 1 : 0,
        wicketType,
        dismissedBatter,
        now
      );

    const newTotalRuns = prevStats.runs + totalRuns;
    const newWickets = prevStats.wickets + (isWicket ? 1 : 0);
    const newLegalBalls = prevStats.legalBalls + (isLegal ? 1 : 0);

    const overCompleted = isLegal && ballInOver === 6;
    let overScoredPredictions = false;
    if (overCompleted) {
      const overRuns =
        existingBalls
          .filter((b) => b.over === overNum)
          .reduce((sum, b) => sum + b.totalRuns, 0) + totalRuns;
      overScoredPredictions = scoreCompletedOverPredictions(
        matchId,
        match.cycle,
        match.current_innings,
        overNum + 1,
        overRuns
      );
    }

    let nextInnings = match.current_innings;
    let nextBatting = match.batting_team;
    let nextBowling = match.bowling_team;
    let nextTarget = match.target;
    let nextStatus: 'live' | 'completed' = 'live';
    let inningsEnded: number | null = null;
    let matchCompleted = false;

    const maxLegalBalls = match.overs_limit * 6;
    const allOut = newWickets >= 10;
    const oversDone = newLegalBalls >= maxLegalBalls;
    const chasedTarget =
      match.current_innings === 2 && match.target !== null && newTotalRuns >= match.target;

    if (allOut || oversDone || chasedTarget) {
      inningsEnded = match.current_innings;
      if (match.current_innings === 1) {
        nextInnings = 2;
        nextBatting = match.team_b;
        nextBowling = match.team_a;
        nextTarget = newTotalRuns + 1;
      } else {
        nextStatus = 'completed';
        matchCompleted = true;
      }
    }

    db.prepare(`
      UPDATE matches
      SET next_seq = ?, current_innings = ?, batting_team = ?, bowling_team = ?,
          target = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(seq, nextInnings, nextBatting, nextBowling, nextTarget, nextStatus, now, matchId);

    db.exec('COMMIT');

    const insertedRow = db
      .prepare('SELECT * FROM balls WHERE id = ?')
      .get(Number(insertRes.lastInsertRowid)) as unknown as BallRow;

    const scoreboard = getMatchSnapshot(matchId)!;

    return {
      ball: rowToBall(insertedRow),
      scoreboard,
      overCompleted,
      overScoredPredictions,
      inningsEnded,
      matchCompleted,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function saveBallCommentary(matchId: string, seq: number, commentary: string): void {
  const db = getDb();
  db.prepare('UPDATE balls SET commentary = ? WHERE match_id = ? AND seq = ?').run(
    commentary,
    matchId,
    seq
  );
}

export function saveInningsSummary(matchId: string, summary: InningsSummary): void {
  const db = getDb();
  const col = summary.innings === 1 ? 'innings_summary_1' : 'innings_summary_2';
  db.prepare(`UPDATE matches SET ${col} = ? WHERE id = ?`).run(JSON.stringify(summary), matchId);
}

/**
 * Starts a fresh match cycle for the looping demo simulator while keeping `seq` strictly monotonic!
 */
export function startNextCycle(matchId: string): ScoreboardSnapshot {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE matches
    SET cycle = cycle + 1,
        status = 'live',
        current_innings = 1,
        batting_team = team_a,
        bowling_team = team_b,
        target = NULL,
        innings_summary_1 = NULL,
        innings_summary_2 = NULL,
        updated_at = ?
    WHERE id = ?
  `).run(now, matchId);
  return getMatchSnapshot(matchId)!;
}

export function pickRandomDelivery(): RecordBallInput {
  const r = Math.random();
  if (r < 0.04) {
    return { extraType: 'wide', runsBatter: 0, extras: 1 };
  }
  if (r < 0.065) {
    const nbRuns = Math.random() < 0.3 ? 4 : Math.random() < 0.5 ? 1 : 0;
    return { extraType: 'no-ball', runsBatter: nbRuns, extras: 1 };
  }
  if (r < 0.13) {
    const wicketTypes = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];
    const wicketType = wicketTypes[Math.floor(Math.random() * wicketTypes.length)];
    return { runsBatter: 0, extras: 0, isWicket: true, wicketType };
  }
  if (r < 0.35) return { runsBatter: 0 };
  if (r < 0.65) return { runsBatter: 1 };
  if (r < 0.77) return { runsBatter: 2 };
  if (r < 0.80) return { runsBatter: 3 };
  if (r < 0.92) return { runsBatter: 4 };
  return { runsBatter: 6 };
}

