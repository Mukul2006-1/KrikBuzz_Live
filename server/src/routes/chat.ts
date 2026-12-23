import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { getDb } from '../db.js';
import { bus } from '../bus.js';
import { moderateChatMessage } from '../ai.js';
import { chatRateLimiter } from '../rateLimit.js';
import { getMatchSnapshot } from '../cricket.js';
import type { ChatMessage } from '../types.js';

export const chatRouter = Router();

chatRouter.get('/:id/chat', (req, res) => {
  const matchId = String(req.params.id);
  if (!getMatchSnapshot(matchId)) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT id, match_id, user_id, user_name, text, created_at
      FROM chat_messages
      WHERE match_id = ?
      ORDER BY id DESC
      LIMIT 60
    `)
    .all(matchId) as Array<{
    id: number;
    match_id: string;
    user_id: string;
    user_name: string;
    text: string;
    created_at: string;
  }>;

  const messages: ChatMessage[] = rows.reverse().map((r) => ({
    id: r.id,
    matchId: r.match_id,
    userId: r.user_id,
    userName: r.user_name,
    text: r.text,
    createdAt: r.created_at,
  }));

  res.json({ messages });
});

chatRouter.post('/:id/chat', requireAuth, async (req: AuthedRequest, res) => {
  const matchId = String(req.params.id);
  if (!getMatchSnapshot(matchId)) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const { text } = (req.body || {}) as { text?: unknown };
  if (typeof text !== 'string' || text.trim().length === 0) {
    res.status(400).json({ error: 'Message text is required' });
    return;
  }
  const cleanText = text.trim().slice(0, 400);

  // Rate limit: 5 messages per 10 seconds per user per match
  const rate = chatRateLimiter.check(`${matchId}:${req.user!.id}`);
  if (!rate.allowed) {
    const retrySec = Math.ceil(rate.retryAfterMs / 1000);
    res.setHeader('Retry-After', String(retrySec));
    res.status(429).json({
      error: `Rate limit exceeded (max 5 messages per 10 seconds). Try again in ${retrySec}s.`,
      retryAfterMs: rate.retryAfterMs,
    });
    return;
  }

  // AI Moderation: block abusive content with HTTP 422
  const moderation = await moderateChatMessage(cleanText);
  if (!moderation.allowed) {
    res.status(422).json({
      error: moderation.reason || 'Message blocked by moderation',
      moderated: true,
    });
    return;
  }

  const db = getDb();
  const createdAt = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO chat_messages (match_id, user_id, user_name, text, created_at)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(matchId, req.user!.id, req.user!.name, cleanText, createdAt);

  const message: ChatMessage = {
    id: Number(result.lastInsertRowid),
    matchId,
    userId: req.user!.id,
    userName: req.user!.name,
    text: cleanText,
    createdAt,
  };

  await bus.publish({ type: 'chat', matchId, message });

  res.status(201).json({ message, remainingInWindow: rate.remaining });
});

