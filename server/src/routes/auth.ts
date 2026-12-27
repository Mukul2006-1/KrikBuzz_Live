import crypto from 'node:crypto';
import { Router } from 'express';
import { getPool, hashPassword, verifyPassword } from '../db.js';
import { signToken, requireAuth, type AuthedRequest } from '../auth.js';
import type { Role } from '../types.js';

export const authRouter = Router();

authRouter.post('/signup', async (req, res) => {
  try {
    const { email, password, name } = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
      name?: unknown;
    };

    if (typeof email !== 'string' || !email.includes('@') || email.trim().length < 5) {
      res.status(400).json({ error: 'Valid email is required' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }
    if (typeof name !== 'string' || name.trim().length < 1) {
      res.status(400).json({ error: 'Name is required' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim().slice(0, 60);
    const pool = getPool();

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const id = crypto.randomUUID();
    const role: Role = 'fan'; // Always fan on self-signup
    const passwordHash = hashPassword(password);

    const inserted = await pool.query<{ created_at: Date }>(
      `INSERT INTO users (id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING created_at`,
      [id, cleanEmail, passwordHash, cleanName, role]
    );

    const user = {
      id,
      email: cleanEmail,
      name: cleanName,
      role,
      createdAt: new Date(inserted.rows[0].created_at).toISOString(),
    };
    const token = signToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('[auth signup]', (err as Error).message);
    res.status(500).json({ error: 'Unable to create account' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = (req.body || {}) as {
      email?: unknown;
      password?: unknown;
    };

    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const { rows } = await getPool().query<{
      id: string;
      email: string;
      password_hash: string;
      name: string;
      role: Role;
      created_at: Date;
    }>(
      'SELECT id, email, password_hash, name, role, created_at FROM users WHERE email = $1',
      [cleanEmail]
    );
    const row = rows[0];

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const user = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: new Date(row.created_at).toISOString(),
    };
    const token = signToken(user);

    res.json({ token, user });
  } catch (err) {
    console.error('[auth login]', (err as Error).message);
    res.status(500).json({ error: 'Unable to log in' });
  }
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});
