import type pg from 'pg';
import { getPool, withTransaction } from './db.js';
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
  is_legal: boolean;
  batter: string;
  bowler: string;
  runs_batter: number;
  extras: number;
  extra_type: ExtraType;
  total_runs: number;
  is_wicket: boolean;
  wicket_type: string | null;
  dismissed_batter: string | null;
  commentary: string | null;
  created_at: Date | string;
}

interface MatchRow {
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
  striker: string | null;
  non_striker: string | null;
  next_batter_idx: number;
  target: number | null;
  next_seq: number;
  innings_summary_1: InningsSummary | string | null;
  innings_summary_2: InningsSummary | string | null;
  updated_at: Date | string;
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
    id: Number(row.id),
    matchId: row.match_id,
    seq: Number(row.seq),
    cycle: Number(row.cycle),
    innings: Number(row.innings),
    over: Number(row.over_num),
    ballInOver: Number(row.ball_in_over),
    displayOver: `${row.over_num}.${row.ball_in_over}`,
    isLegal: Boolean(row.is_legal),
    batter: row.batter,
    bowler: row.bowler,
    runsBatter: Number(row.runs_batter),
    extras: Number(row.extras),
    extraType: row.extra_type,
    totalRuns: Number(row.total_runs),
    isWicket: Boolean(row.is_wicket),
    wicketType: row.wicket_type,
    dismissedBatter: row.dismissed_batter,
    commentary: row.commentary,
    createdAt: new Date(row.created_at).toISOString(),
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
      batters: [
        'Batter 1',
        'Batter 2',
        'Batter 3',
        'Batter 4',
        'Batter 5',
        'Batter 6',
        'Batter 7',
        'Batter 8',
        'Batter 9',
        'Batter 10',
        'Batter 11',
      ],
      bowlers: ['Bowler 1', 'Bowler 2', 'Bowler 3', 'Bowler 4', 'Bowler 5'],
    }
  );
}

function computeStatsFromBalls(
  balls: BallRecord[],
  strikerName?: string | null
): {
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
      b = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: false,
      };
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
    b.onStrike = Boolean(strikerName && b.name === strikerName && !b.isOut);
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

function parseSummary(val: InningsSummary | string | null): InningsSummary | null {
  if (!val) return null;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as InningsSummary;
    } catch {
      return null;
    }
  }
  return val;
}

export async function getMatchBallsSince(matchId: string, sinceSeq: number): Promise<BallRecord[]> {
  const { rows } = await getPool().query<BallRow>(
    'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC',
    [matchId, sinceSeq]
  );
  return rows.map(rowToBall);
}

export async function getCycleBalls(
  matchId: string,
  cycle: number,
  innings?: number,
  client?: pg.PoolClient
): Promise<BallRecord[]> {
  const executor = client ?? getPool();
  const { rows } =
    innings !== undefined
      ? await executor.query<BallRow>(
          'SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 AND innings = $3 ORDER BY seq ASC',
          [matchId, cycle, innings]
        )
      : await executor.query<BallRow>(
          'SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 ORDER BY seq ASC',
          [matchId, cycle]
        );
  return rows.map(rowToBall);
}

function buildSnapshot(match: MatchRow, inningsBalls: BallRecord[]): ScoreboardSnapshot {
  const roster = getRoster(match.batting_team);
  const striker = match.striker || roster.batters[0];
  const nonStriker = match.non_striker || roster.batters[1];

  const stats = computeStatsFromBalls(inningsBalls, striker);

  const completedOvers = Math.floor(stats.legalBalls / 6);
  const currentOverNumber = Math.min(match.overs_limit, completedOvers + 1);

  let nextPredictableOver = { innings: match.current_innings, over: 1 };
  const startedOvers = new Set(inningsBalls.map((b) => b.over + 1));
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
  const s1 = parseSummary(match.innings_summary_1);
  const s2 = parseSummary(match.innings_summary_2);
  if (s1) inningsSummaries.push(s1);
  if (s2) inningsSummaries.push(s2);

  // Build ordered currentBatters: [striker*, nonStriker]
  const findOrEmpty = (name: string, onStrike: boolean): BatterStats => {
    const existing = stats.batters.find((b) => b.name === name);
    if (existing) {
      return { ...existing, onStrike };
    }
    return {
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      isOut: false,
      dismissal: null,
      onStrike,
    };
  };

  const currentBatters: BatterStats[] = [
    findOrEmpty(striker, true),
    findOrEmpty(nonStriker, false),
  ];

  const currentBowler =
    inningsBalls.length > 0
      ? stats.bowlers.find((bw) => bw.name === inningsBalls[inningsBalls.length - 1].bowler) || null
      : null;

  return {
    id: match.id,
    title: match.title,
    teamA: match.team_a,
    teamB: match.team_b,
    oversLimit: match.overs_limit,
    status: match.status,
    cycle: Number(match.cycle),
    currentInnings: Number(match.current_innings),
    battingTeam: match.batting_team,
    bowlingTeam: match.bowling_team,
    striker,
    nonStriker,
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
    lastSeq: Number(match.next_seq),
    lastSixBalls: inningsBalls.slice(-6),
    currentBatters,
    currentBowler,
    inningsSummaries,
    updatedAt: new Date(match.updated_at).toISOString(),
  };
}

export async function getMatchSnapshot(
  matchId: string,
  client?: pg.PoolClient
): Promise<ScoreboardSnapshot | null> {
  const executor = client ?? getPool();
  const { rows } = await executor.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [
    matchId,
  ]);
  const match = rows[0];
  if (!match) return null;

  const inningsBalls = await getCycleBalls(matchId, match.cycle, match.current_innings, client);
  return buildSnapshot(match, inningsBalls);
}

export async function getAllMatches(): Promise<ScoreboardSnapshot[]> {
  const { rows } = await getPool().query<{ id: string }>('SELECT id FROM matches ORDER BY id ASC');
  const out: ScoreboardSnapshot[] = [];
  for (const r of rows) {
    const snap = await getMatchSnapshot(r.id);
    if (snap) out.push(snap);
  }
  return out;
}

export async function getMatchAnalytics(matchId: string) {
  const snapshot = await getMatchSnapshot(matchId);
  if (!snapshot) return null;

  const allBalls = await getCycleBalls(matchId, snapshot.cycle);
  const innings1Balls = allBalls.filter((b) => b.innings === 1);
  const innings2Balls = allBalls.filter((b) => b.innings === 2);

  const inn1Stats = computeStatsFromBalls(
    innings1Balls,
    snapshot.currentInnings === 1 ? snapshot.striker : null
  );
  const inn2Stats = computeStatsFromBalls(
    innings2Balls,
    snapshot.currentInnings === 2 ? snapshot.striker : null
  );

  const allStats = computeStatsFromBalls(allBalls, snapshot.striker);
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
 * Atomically records a delivery with proper two-batter strike rotation,
 * advances match state, and scores predictions when an over completes.
 */
export async function recordBall(
  matchId: string,
  input: RecordBallInput = {}
): Promise<RecordBallResult> {
  return withTransaction(async (client) => {
    const matchRes = await client.query<MatchRow>(
      'SELECT * FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );
    const match = matchRes.rows[0];
    if (!match) throw new Error('Match not found');
    if (match.status === 'completed') throw new Error('Match is completed');

    const existingBalls = await getCycleBalls(matchId, match.cycle, match.current_innings, client);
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

    let striker = match.striker || rosterBat.batters[0];
    let nonStriker = match.non_striker || rosterBat.batters[1];
    let nextBatterIdx = Number.isInteger(match.next_batter_idx) ? match.next_batter_idx : 2;

    const batter = input.batter || striker;
    const bowler = input.bowler || rosterBowl.bowlers[overNum % rosterBowl.bowlers.length] || 'Bowler';
    const dismissedBatter = isWicket ? input.dismissedBatter || batter : null;

    const seq = Number(match.next_seq) + 1;

    const insertRes = await client.query<BallRow>(
      `
        INSERT INTO balls (
          match_id, seq, cycle, innings, over_num, ball_in_over, is_legal,
          batter, bowler, runs_batter, extras, extra_type, total_runs,
          is_wicket, wicket_type, dismissed_batter, commentary
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NULL)
        RETURNING *
      `,
      [
        matchId,
        seq,
        match.cycle,
        match.current_innings,
        overNum,
        ballInOver,
        isLegal,
        batter,
        bowler,
        runsBatter,
        extras,
        extraType,
        totalRuns,
        isWicket,
        wicketType,
        dismissedBatter,
      ]
    );

    const newTotalRuns = prevStats.runs + totalRuns;
    const newWickets = prevStats.wickets + (isWicket ? 1 : 0);
    const newLegalBalls = prevStats.legalBalls + (isLegal ? 1 : 0);

    // 1. Replace dismissed batter with next incoming batter
    if (isWicket && newWickets < 10 && nextBatterIdx < rosterBat.batters.length) {
      const incoming = rosterBat.batters[nextBatterIdx];
      nextBatterIdx += 1;
      if (dismissedBatter === nonStriker) {
        nonStriker = incoming;
      } else {
        striker = incoming;
      }
    }

    // 2. Swap strike if batters ran an odd number of runs
    let runningRuns = runsBatter;
    if (extraType === 'bye' || extraType === 'leg-bye') {
      runningRuns = extras;
    } else if (extraType === 'wide') {
      runningRuns = Math.max(0, extras - 1);
    }
    if (runningRuns % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    // 3. Swap strike at the end of an over (6th legal ball)
    const overCompleted = isLegal && ballInOver === 6;
    if (overCompleted) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    // Score predictions when over completes
    let overScoredPredictions = false;
    if (overCompleted) {
      const overRuns =
        existingBalls
          .filter((b) => b.over === overNum)
          .reduce((sum, b) => sum + b.totalRuns, 0) + totalRuns;
      overScoredPredictions = await scoreCompletedOverPredictions(
        client,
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
        const inn2Roster = getRoster(nextBatting);
        striker = inn2Roster.batters[0];
        nonStriker = inn2Roster.batters[1];
        nextBatterIdx = 2;
      } else {
        nextStatus = 'completed';
        matchCompleted = true;
      }
    }

    await client.query(
      `
        UPDATE matches
        SET next_seq = $1,
            current_innings = $2,
            batting_team = $3,
            bowling_team = $4,
            striker = $5,
            non_striker = $6,
            next_batter_idx = $7,
            target = $8,
            status = $9,
            updated_at = NOW()
        WHERE id = $10
      `,
      [
        seq,
        nextInnings,
        nextBatting,
        nextBowling,
        striker,
        nonStriker,
        nextBatterIdx,
        nextTarget,
        nextStatus,
        matchId,
      ]
    );

    const ball = rowToBall(insertRes.rows[0]);
    const scoreboard = (await getMatchSnapshot(matchId, client))!;

    return {
      ball,
      scoreboard,
      overCompleted,
      overScoredPredictions,
      inningsEnded,
      matchCompleted,
    };
  });
}

export async function saveBallCommentary(
  matchId: string,
  seq: number,
  commentary: string
): Promise<void> {
  await getPool().query(
    'UPDATE balls SET commentary = $1 WHERE match_id = $2 AND seq = $3',
    [commentary, matchId, seq]
  );
}

export async function saveInningsSummary(
  matchId: string,
  summary: InningsSummary
): Promise<void> {
  const col = summary.innings === 1 ? 'innings_summary_1' : 'innings_summary_2';
  await getPool().query(`UPDATE matches SET ${col} = $1::jsonb WHERE id = $2`, [
    JSON.stringify(summary),
    matchId,
  ]);
}

/**
 * Starts a fresh match cycle for the looping demo simulator while keeping `seq` strictly monotonic!
 */
export async function startNextCycle(matchId: string): Promise<ScoreboardSnapshot> {
  const pool = getPool();
  const matchRes = await pool.query<{ team_a: string }>('SELECT team_a FROM matches WHERE id = $1', [
    matchId,
  ]);
  const teamA = matchRes.rows[0]?.team_a || 'Mumbai Mavericks';
  const roster = getRoster(teamA);

  await pool.query(
    `
      UPDATE matches
      SET cycle = cycle + 1,
          status = 'live',
          current_innings = 1,
          batting_team = team_a,
          bowling_team = team_b,
          striker = $1,
          non_striker = $2,
          next_batter_idx = 2,
          target = NULL,
          innings_summary_1 = NULL,
          innings_summary_2 = NULL,
          updated_at = NOW()
      WHERE id = $3
    `,
    [roster.batters[0], roster.batters[1], matchId]
  );

  return (await getMatchSnapshot(matchId))!;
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
