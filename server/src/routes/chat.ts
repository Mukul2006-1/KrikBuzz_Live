import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { getPool } from '../db.js';
import { bus } from '../bus.js';
import { moderateChatMessage } from '../ai.js';
import { chatRateLimiter } from '../rateLimit.js';
import { getMatchSnapshot } from '../cricket.js';
import type { ChatMessage } from '../types.js';

export const chatRouter = Router();

chatRouter.get('/:id/chat', async (req, res) => {
  try {
    const matchId = String(req.params.id);
    if (!(await getMatchSnapshot(matchId))) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const { rows } = await getPool().query<{
      id: number;
      match_id: string;
      user_id: string;
      user_name: string;
      text: string;
      created_at: Date;
    }>(
      `SELECT id, match_id, user_id, user_name, text, created_at
       FROM chat_messages
       WHERE match_id = $1
       ORDER BY id DESC
       LIMIT 60`,
      [matchId]
    );

    const messages: ChatMessage[] = rows.reverse().map((r) => ({
      id: Number(r.id),
      matchId: r.match_id,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

chatRouter.post('/:id/chat', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const matchId = String(req.params.id);
    if (!(await getMatchSnapshot(matchId))) {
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

    const { rows } = await getPool().query<{ id: number; created_at: Date }>(
      `INSERT INTO chat_messages (match_id, user_id, user_name, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [matchId, req.user!.id, req.user!.name, cleanText]
    );

    const message: ChatMessage = {
      id: Number(rows[0].id),
      matchId,
      userId: req.user!.id,
      userName: req.user!.name,
      text: cleanText,
      createdAt: new Date(rows[0].created_at).toISOString(),
    };

    await bus.publish({ type: 'chat', matchId, message });

    res.status(201).json({ message, remainingInWindow: rate.remaining });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
