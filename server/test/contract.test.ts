import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'krikbuzz-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');
process.env.SIMULATOR_ENABLED = 'false';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'TestAdminPassword123!';
process.env.JWT_SECRET = 'test-secret-key';

const { startServer } = await import('../src/index.ts');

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

describe('Krikbuzz Live Contract & Core Requirements', () => {
  before(async () => {
    const started = await startServer(0);
    const addr = started.server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
    shutdownFn = started.shutdown;
  });

  after(async () => {
    if (shutdownFn) await shutdownFn();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const { status, data } = await jsonGet('/api/health');
    assert.equal(status, 200);
    assert.deepEqual(data, { status: 'ok' });
  });

  it('M1: signup creates fan, login works, simulate enforces admin role', async () => {
    const signup = await jsonPost('/api/auth/signup', {
      email: 'fan1@test.local',
      password: 'Password123!',
      name: 'Fan One',
      role: 'admin', // Attempt privilege escalation — must be ignored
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

    // Unauthenticated simulate -> 401
    const unauth = await jsonPost('/api/matches/demo/simulate', {});
    assert.equal(unauth.status, 401);

    // Fan simulate -> 403
    const forbidden = await jsonPost('/api/matches/demo/simulate', {}, fanToken);
    assert.equal(forbidden.status, 403);
  });

  it('M4: predictions lock on over start, enforce uniqueness, and score correctly', async () => {
    // Place prediction for Inn 1 Over 1 -> bucket 6-10
    const pred1 = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 1, bucket: '6-10' },
      fanToken
    );
    assert.equal(pred1.status, 201);

    // Duplicate prediction for same over -> 409
    const dup = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 1, bucket: '0-5' },
      fanToken
    );
    assert.equal(dup.status, 409);

    // Place prediction for Inn 1 Over 2 -> bucket 0-5 (will be adjacent if over 2 gets 6-10 runs)
    const pred2 = await jsonPost(
      '/api/matches/demo/predictions',
      { innings: 1, over: 2, bucket: '0-5' },
      fanToken
    );
    assert.equal(pred2.status, 201);
  });

  it('M2: legal balls only count toward overs; wides/no-balls add runs without advancing ball count', async () => {
    // Deliver 1 wide (not legal) + 6 legal balls (total runs: 1 + 1 + 2 + 4 + 0 + 1 + 0 = 9 => bucket 6-10)
    const wide = await jsonPost(
      '/api/matches/demo/simulate',
      { extraType: 'wide', runsBatter: 0, extras: 1 },
      adminToken
    );
    assert.equal(wide.status, 200);
    assert.equal(wide.data.scoreboard.runs, 1);
    assert.equal(wide.data.scoreboard.overs, '0.0');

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

    const legalRuns = [1, 2, 4, 0, 1, 0];
    let lastSim: any = null;
    for (const r of legalRuns) {
      lastSim = await jsonPost(
        '/api/matches/demo/simulate',
        { runsBatter: r, extraType: null },
        adminToken
      );
      assert.equal(lastSim.status, 200);
    }

    assert.equal(lastSim.data.scoreboard.runs, 9);
    assert.equal(lastSim.data.scoreboard.overs, '1.0');
    assert.equal(lastSim.data.scoreboard.runRate, 9);

    // Check leaderboard: Fan One predicted 6-10, actual over 1 was 9 => 10 points!
    const lb = await jsonGet('/api/matches/demo/leaderboard');
    assert.equal(lb.status, 200);
    assert.equal(lb.data.leaderboard[0].name, 'Fan One');
    assert.equal(lb.data.leaderboard[0].points, 10);
  });

  it('M3: GET /balls?since=<seq> and WS /ws?matchId=demo&since=<seq> replay missed balls in order before live ones', async () => {
    const rest = await jsonGet('/api/matches/demo/balls?since=3');
    assert.equal(rest.status, 200);
    assert.ok(rest.data.balls.length >= 4);
    assert.ok(rest.data.balls.every((b: any) => b.seq > 3));

    const receivedBallSeqs: number[] = [];
    const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=4`);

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

    // Missed seqs should be 5, 6, 7 strictly ascending
    assert.deepEqual(receivedBallSeqs, [5, 6, 7]);

    // Live ball should arrive within 1 second
    const liveSeqPromise = new Promise<number>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Live ball did not arrive within 1s')), 1000);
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

    const sim = await jsonPost(
      '/api/matches/demo/simulate',
      { runsBatter: 6, extraType: null },
      adminToken
    );
    const liveSeq = await liveSeqPromise;
    assert.equal(liveSeq, sim.data.ball.seq);
    assert.equal(liveSeq, 8);
    ws.close();
  });

  it('M5: chat blocks abusive messages with 422 and enforces 5 msg / 10s rate limit (429)', async () => {
    // Abusive message -> 422
    const abuse = await jsonPost(
      '/api/matches/demo/chat',
      { text: 'You are a fucking idiot' },
      fanToken
    );
    assert.equal(abuse.status, 422);

    // Use a fresh user so rate limit count starts clean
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
    assert.ok(scoreQ.data.answer.includes('15/0'));

    const refuseQ = await jsonPost('/api/matches/demo/ask', {
      question: 'What is the weather tomorrow in Mumbai?',
    });
    assert.equal(refuseQ.status, 200);
    assert.equal(refuseQ.data.grounded, false);
    assert.match(refuseQ.data.answer, /cannot answer|not in the match data/i);
  });
});

