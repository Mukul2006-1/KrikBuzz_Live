import crypto from 'node:crypto';
import pg from 'pg';
import { config } from './config.js';
const { Pool } = pg;
let poolInstance = null;
export function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}
export function verifyPassword(password, storedHash) {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex)
        return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length)
        return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}
function shouldUseSsl(connectionString) {
    if (config.pgSslMode === 'disable')
        return false;
    if (config.pgSslMode === 'require')
        return true;
    try {
        const u = new URL(connectionString);
        const host = u.hostname.toLowerCase();
        return host !== 'localhost' && host !== '127.0.0.1' && host !== 'postgres';
    }
    catch {
        return false;
    }
}
export function getPool() {
    if (poolInstance)
        return poolInstance;
    const useSsl = shouldUseSsl(config.databaseUrl);
    poolInstance = new Pool({
        connectionString: config.databaseUrl,
        max: 15,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 20_000,
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    poolInstance.on('error', (err) => {
        console.error('[postgres pool]', err.message);
    });
    return poolInstance;
}
export async function withTransaction(fn) {
    const client = await getPool().connect();
    try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
    }
    catch (err) {
        await client.query('ROLLBACK').catch(() => { });
        throw err;
    }
    finally {
        client.release();
    }
}
export async function initDb() {
    const pool = getPool();
    // Quick connectivity check with helpful error message
    await pool.query('SELECT 1');
    await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('fan', 'admin')) DEFAULT 'fan',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      team_a TEXT NOT NULL,
      team_b TEXT NOT NULL,
      overs_limit INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL CHECK(status IN ('live', 'completed')) DEFAULT 'live',
      cycle INTEGER NOT NULL DEFAULT 1,
      current_innings INTEGER NOT NULL DEFAULT 1,
      batting_team TEXT NOT NULL,
      bowling_team TEXT NOT NULL,
      striker TEXT,
      non_striker TEXT,
      next_batter_idx INTEGER NOT NULL DEFAULT 2,
      target INTEGER,
      next_seq INTEGER NOT NULL DEFAULT 0,
      innings_summary_1 JSONB,
      innings_summary_2 JSONB,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE matches ADD COLUMN IF NOT EXISTS striker TEXT;
    ALTER TABLE matches ADD COLUMN IF NOT EXISTS non_striker TEXT;
    ALTER TABLE matches ADD COLUMN IF NOT EXISTS next_batter_idx INTEGER NOT NULL DEFAULT 2;

    CREATE TABLE IF NOT EXISTS balls (
      id SERIAL PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL,
      cycle INTEGER NOT NULL DEFAULT 1,
      innings INTEGER NOT NULL,
      over_num INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      is_legal BOOLEAN NOT NULL,
      batter TEXT NOT NULL,
      bowler TEXT NOT NULL,
      runs_batter INTEGER NOT NULL,
      extras INTEGER NOT NULL,
      extra_type TEXT,
      total_runs INTEGER NOT NULL,
      is_wicket BOOLEAN NOT NULL,
      wicket_type TEXT,
      dismissed_batter TEXT,
      commentary TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(match_id, seq)
    );

    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
    CREATE INDEX IF NOT EXISTS idx_balls_match_cycle ON balls(match_id, cycle, innings, over_num);

    CREATE TABLE IF NOT EXISTS predictions (
      id SERIAL PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cycle INTEGER NOT NULL DEFAULT 1,
      innings INTEGER NOT NULL,
      over_num INTEGER NOT NULL,
      bucket TEXT NOT NULL CHECK(bucket IN ('0-5', '6-10', '11+')),
      actual_runs INTEGER,
      points_awarded INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(match_id, user_id, cycle, innings, over_num)
    );

    CREATE INDEX IF NOT EXISTS idx_predictions_match_lookup
      ON predictions(match_id, cycle, innings, over_num);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id SERIAL PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_name TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_chat_match_id ON chat_messages(match_id, id DESC);
  `);
    // Seed default demo match (idempotent)
    await pool.query(`
      INSERT INTO matches (
        id, title, team_a, team_b, overs_limit, status, cycle,
        current_innings, batting_team, bowling_team, striker, non_striker, next_batter_idx,
        target, next_seq, updated_at
      ) VALUES ($1, $2, $3, $4, 5, 'live', 1, 1, $5, $6, $7, $8, 2, NULL, 0, NOW())
      ON CONFLICT (id) DO NOTHING
    `, [
        'demo',
        'Mumbai Mavericks vs Bengaluru Blazers',
        'Mumbai Mavericks',
        'Bengaluru Blazers',
        'Mumbai Mavericks',
        'Bengaluru Blazers',
        'Rohit Sharma',
        'Ishan Kishan',
    ]);
    // Backfill striker/non_striker for pre-existing demo rows missing crease state
    await pool.query(`
      UPDATE matches
      SET striker = 'Rohit Sharma', non_striker = 'Ishan Kishan', next_batter_idx = 2
      WHERE id = 'demo' AND (striker IS NULL OR non_striker IS NULL)
    `);
    // Seed admin user (idempotent)
    await pool.query(`
      INSERT INTO users (id, email, password_hash, name, role, created_at)
      VALUES ($1, $2, $3, $4, 'admin', NOW())
      ON CONFLICT (email) DO NOTHING
    `, [crypto.randomUUID(), config.adminEmail, hashPassword(config.adminPassword), config.adminName]);
    console.log('[db] PostgreSQL connected and schema ready');
}
export async function closeDb() {
    if (poolInstance) {
        await poolInstance.end();
        poolInstance = null;
    }
}
//# sourceMappingURL=db.js.map