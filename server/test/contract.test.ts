import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  'postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz';
process.env.SIMULATOR_ENABLED = 'false';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'TestAdminPassword123!';
process.env.JWT_SECRET = 'test-secret-key';
// Keep contract tests fast, deterministic, and free of external LLM latency/quota
process.env.GEMINI_API_KEY = '';
process.env.GOOGLE_API_KEY = '';
process.env.GROQ_API_KEY = '';
process.env.OPENROUTER_API_KEY = '';

const { startServer } = await import('../src/index.ts');
const { getPool } = await import('../src/db.ts');
const { startNextCycle } = await import('../src/cricket.ts');

let baseUrl = '';
let wsBaseUrl = '';
let shutdownFn: () => Promise<void>;
let fanToken = '';
let adminToken = '';

async function jsonPost(urlPath: string, body: unknown, token?: string) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

async function jsonGet(urlPath: string, token?: string) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

describe('Krikbuzz Live Contract & Core Requirements (PostgreSQL)', () => {
  before(async () => {
    const started = await startServer(0);
    const addr = started.server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
    shutdownFn = started.shutdown;

    // Clean test state deterministically
    const pool = getPool();
    await pool.query('TRUNCATE chat_messages, predictions, balls RESTART IDENTITY CASCADE');
    await pool.query(
      `UPDATE matches
       SET cycle = 1, current_innings = 1, batting_team = team_a, bowling_team = team_b,
           striker = 'Rohit Sharma', non_striker = 'Ishan Kishan', next_batter_idx = 2,
           target = NULL, next_seq = 0, status = 'live',
           innings_summary_1 = NULL, innings_summary_2 = NULL
       WHERE id = 'demo'`
    );
    await pool.query("DELETE FROM users WHERE email LIKE '%@test.local' AND email <> $1", [
      process.env.ADMIN_EMAIL,
    ]);
  });

  after(async () => {
    if (shutdownFn) await shutdownFn();
  });

  it('GET /api/health returns { status: "ok" } and /api/status reports postgres', async () => {
    const health = await jsonGet('/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(health.data, { status: 'ok' });

    const status = await jsonGet('/api/status');
    assert.equal(status.status, 200);
    assert.equal(status.data.db, 'postgres');
    assert.ok(['gemini', 'groq', 'openrouter', 'fallback'].includes(status.data.aiProvider));
  });

  it('M1: signup creates fan, login works, simulate enforces admin role', async () => {
    const signup = await jsonPost('/api/auth/signup', {
      email: 'fan1@test.local',
      password: 'Password123!',
      name: 'Fan One',
      role: 'admin',
    });
    assert.equal(signup.status, 201);
    assert.ok(signup.data.token);
    assert.equal(signup.data.user.role, 'fan');
    fanToken = signup.data.token;

    const fanLogin = await jsonPost('/api/auth/login', {
      email: 'fan1@test.local',
      password: 'Password123!',
    });
    assert.equal(fanLogin.status, 200);
    assert.ok(fanLogin.data.token);

    const adminLogin = await jsonPost('/api/auth/login', {
      email: 'admin@test.local',
      password: 'TestAdminPassword123!',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');
    adminToken = adminLogin.data.token;

    const unauth = await jsonPost('/api/matches/demo/simulate', {});
    assert.equal(unauth.status, 401);

    const forbidden = await jsonPost('/api/matches/demo/simulate', {}, fanToken);
    assert.equal(forbidden.status, 403);
  });

  it('M4: predictions lock on over start, enforce uniqueness, and score correctly', async () => {
    const pred1 = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 1, bucket: '6-10' },
      fanToken
    );
    assert.equal(pred1.status, 201);

    const dup = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 1, bucket: '0-5' },
      fanToken
    );
    assert.equal(dup.status, 409);

    const pred2 = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 2, bucket: '0-5' },
      fanToken
    );
    assert.equal(pred2.status, 201);
  });

  it('M2 + Strike Rotation: 2 batters at crease, odd runs swap, end-of-over swaps, legal balls only count', async () => {
    // Ball 0.0 wide (1 extra, 0 running runs) -> striker remains Rohit Sharma
    const wide = await jsonPost(
      '/api/matches/demo/simulate',
      { extraType: 'wide', runsBatter: 0, extras: 1 },
      adminToken
    );
    assert.equal(wide.status, 200);
    assert.equal(wide.data.scoreboard.runs, 1);
    assert.equal(wide.data.scoreboard.overs, '0.0');
    assert.equal(wide.data.scoreboard.striker, 'Rohit Sharma');
    assert.equal(wide.data.scoreboard.nonStriker, 'Ishan Kishan');

    // Prediction for over 1 must now be locked (409)
    const fan2 = await jsonPost('/api/auth/signup', {
      email: 'fan2@test.local',
      password: 'Password123!',
      name: 'Fan Two',
    });
    const locked = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 1, bucket: '6-10' },
      fan2.data.token
    );
    assert.equal(locked.status, 409);

    // 0.1: Rohit scores 1 -> swap to Ishan Kishan
    const b1 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 1 }, adminToken);
    assert.equal(b1.data.ball.batter, 'Rohit Sharma');
    assert.equal(b1.data.scoreboard.striker, 'Ishan Kishan');

    // 0.2: Ishan scores 2 -> stays Ishan
    const b2 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 2 }, adminToken);
    assert.equal(b2.data.ball.batter, 'Ishan Kishan');
    assert.equal(b2.data.scoreboard.striker, 'Ishan Kishan');

    // 0.3: Ishan hits 4 -> stays Ishan
    const b3 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 4 }, adminToken);
    assert.equal(b3.data.scoreboard.striker, 'Ishan Kishan');

    // 0.4: Ishan dot -> stays Ishan
    await jsonPost('/api/matches/demo/simulate', { runsBatter: 0 }, adminToken);

    // 0.5: Ishan scores 1 -> swap to Rohit
    const b5 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 1 }, adminToken);
    assert.equal(b5.data.scoreboard.striker, 'Rohit Sharma');

    // 0.6: Rohit dot -> END OF OVER swaps to Ishan for 1.1!
    const b6 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 0 }, adminToken);
    assert.equal(b6.data.scoreboard.runs, 9);
    assert.equal(b6.data.scoreboard.overs, '1.0');
    assert.equal(b6.data.scoreboard.runRate, 9);
    assert.equal(b6.data.scoreboard.striker, 'Ishan Kishan');
    assert.equal(b6.data.scoreboard.nonStriker, 'Rohit Sharma');
    assert.equal(b6.data.scoreboard.currentBatters.length, 2);

    // Leaderboard: Fan One predicted 6-10, actual over 1 was 9 => 10 points!
    const lb = await jsonGet('/api/matches/demo/leaderboard');
    assert.equal(lb.status, 200);
    assert.equal(lb.data.leaderboard[0].name, 'Fan One');
    assert.equal(lb.data.leaderboard[0].points, 10);

    // 1.1: Ishan scores 1 -> swaps to Rohit
    const ov2b1 = await jsonPost('/api/matches/demo/simulate', { runsBatter: 1 }, adminToken);
    assert.equal(ov2b1.data.ball.batter, 'Ishan Kishan');
    assert.equal(ov2b1.data.scoreboard.striker, 'Rohit Sharma');

    // 1.2: Wicket on Rohit -> Suryakumar Yadav comes in as striker!
    const wkt = await jsonPost(
      '/api/matches/demo/simulate',
      { runsBatter: 0, isWicket: true, wicketType: 'bowled' },
      adminToken
    );
    assert.equal(wkt.data.ball.dismissedBatter, 'Rohit Sharma');
    assert.equal(wkt.data.scoreboard.striker, 'Suryakumar Yadav');
    assert.equal(wkt.data.scoreboard.nonStriker, 'Ishan Kishan');
  });

  it('M3: GET /balls?since=<seq> and WS /ws?matchId=demo&since=<seq> replay missed balls in order before live ones', async () => {
    const rest = await jsonGet('/api/matches/demo/balls?since=5');
    assert.equal(rest.status, 200);
    assert.ok(rest.data.balls.length >= 4);
    assert.ok(rest.data.balls.every((b: any) => b.seq > 5));

    const receivedBallSeqs: number[] = [];
    const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=6`);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WS timeout')), 4000);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          receivedBallSeqs.push(msg.seq);
        }
        if (msg.type === 'caught_up') {
          clearTimeout(timeout);
          resolve();
        }
      });
      ws.on('error', reject);
    });

    assert.deepEqual(receivedBallSeqs, [7, 8, 9]);

    const liveSeqPromise = new Promise<number>((resolve, reject) => {
      // Allow time for remote cloud PostgreSQL round-trips; WS fan-out itself is immediate
      const t = setTimeout(() => reject(new Error('Live ball did not arrive in time')), 10_000);
      const handler = (raw: WebSocket.RawData) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          clearTimeout(t);
          ws.off('message', handler);
          resolve(msg.seq);
        }
      };
      ws.on('message', handler);
    });

    try {
      const sim = await jsonPost(
        '/api/matches/demo/simulate',
        { runsBatter: 6, extraType: null },
        adminToken
      );
      const liveSeq = await liveSeqPromise;
      assert.equal(liveSeq, sim.data.ball.seq);
      assert.equal(liveSeq, 10);
    } finally {
      ws.close();
    }
  });

  it('M5: chat blocks abusive messages with 422 and enforces 5 msg / 10s rate limit (429)', async () => {
    const abuse = await jsonPost(
      '/api/matches/demo/chat',
      { text: 'You are a fucking idiot' },
      fanToken
    );
    assert.equal(abuse.status, 422);

    const fresh = await jsonPost('/api/auth/signup', {
      email: 'chatter@test.local',
      password: 'Password123!',
      name: 'Chatter',
    });
    const chatToken = fresh.data.token;

    for (let i = 1; i <= 5; i++) {
      const ok = await jsonPost('/api/matches/demo/chat', { text: `Go team ${i}!` }, chatToken);
      assert.equal(ok.status, 201);
    }
    const limited = await jsonPost('/api/matches/demo/chat', { text: 'Spam 6' }, chatToken);
    assert.equal(limited.status, 429);
  });

  it('M6: Ask the match answers from stored DB stats and refuses out-of-scope questions', async () => {
    const scoreQ = await jsonPost('/api/matches/demo/ask', {
      question: 'What is the current score?',
    });
    assert.equal(scoreQ.status, 200);
    assert.ok(scoreQ.data.answer.includes('16/1'));

    const refuseQ = await jsonPost('/api/matches/demo/ask', {
      question: 'What is the weather tomorrow in Mumbai?',
    });
    assert.equal(refuseQ.status, 200);
    assert.equal(refuseQ.data.grounded, false);
    assert.match(refuseQ.data.answer, /cannot answer|not in the match data/i);
  });

  it('Cycle isolation: starting next cycle clears scoreboard/analytics while keeping seq monotonic', async () => {
    const nextSnap = await startNextCycle('demo');
    assert.equal(nextSnap.cycle, 2);
    assert.equal(nextSnap.runs, 0);
    assert.equal(nextSnap.wickets, 0);
    assert.equal(nextSnap.lastSeq, 10);
    assert.equal(nextSnap.striker, 'Rohit Sharma');
    assert.equal(nextSnap.nonStriker, 'Ishan Kishan');

    const analytics = await jsonGet('/api/matches/demo/analytics');
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.totalBallsRecorded, 0);
  });
});
