import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, hashPassword, verifyPassword } from '../db.js';
import { signToken, requireAuth, type AuthedRequest } from '../auth.js';
import type { Role } from '../types.js';

export const authRouter = Router();

authRouter.post('/signup', (req, res) => {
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
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as
    | { id: string }
    | undefined;
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const id = crypto.randomUUID();
  const role: Role = 'fan'; // Always fan on self-signup
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(`
    INSERT INTO users (id, email, password_hash, name, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, cleanEmail, passwordHash, cleanName, role, createdAt);

  const user = { id, email: cleanEmail, name: cleanName, role, createdAt };
  const token = signToken(user);

  res.status(201).json({ token, user });
});

authRouter.post('/login', (req, res) => {
  const { email, password } = (req.body || {}) as {
    email?: unknown;
    password?: unknown;
  };

  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const db = getDb();
  const row = db
    .prepare('SELECT id, email, password_hash, name, role, created_at FROM users WHERE email = ?')
    .get(cleanEmail) as
    | {
        id: string;
        email: string;
        password_hash: string;
        name: string;
        role: Role;
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const user = {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.created_at,
  };
  const token = signToken(user);

  res.json({ token, user });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

