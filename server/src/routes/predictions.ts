import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { getLeaderboard, getUserPredictions, placePrediction } from '../predictions.js';
import { getMatchSnapshot } from '../cricket.js';
import type { PredictionBucket } from '../types.js';

export const predictionsRouter = Router();

predictionsRouter.post('/:id/predictions', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const matchId = String(req.params.id);
    const { innings, over, bucket } = (req.body || {}) as {
      innings?: unknown;
      over?: unknown;
      bucket?: unknown;
    };

    const result = await placePrediction({
      matchId,
      userId: req.user!.id,
      innings: Number(innings),
      over: Number(over),
      bucket: bucket as PredictionBucket,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ prediction: result.prediction });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

predictionsRouter.get('/:id/predictions/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const matchId = String(req.params.id);
    if (!(await getMatchSnapshot(matchId))) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    res.json({ predictions: await getUserPredictions(matchId, req.user!.id) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

predictionsRouter.get('/:id/leaderboard', async (req, res) => {
  try {
    const matchId = String(req.params.id);
    if (!(await getMatchSnapshot(matchId))) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    res.json({ leaderboard: await getLeaderboard(matchId) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
