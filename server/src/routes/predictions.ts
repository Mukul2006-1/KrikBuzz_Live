import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { getLeaderboard, getUserPredictions, placePrediction } from '../predictions.js';
import { getMatchSnapshot } from '../cricket.js';
import type { PredictionBucket } from '../types.js';

export const predictionsRouter = Router();

predictionsRouter.post('/:id/predictions', requireAuth, (req: AuthedRequest, res) => {
  const matchId = String(req.params.id);
  const { innings, over, bucket } = (req.body || {}) as {
    innings?: unknown;
    over?: unknown;
    bucket?: unknown;
  };

  const result = placePrediction({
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
});

predictionsRouter.get('/:id/predictions/me', requireAuth, (req: AuthedRequest, res) => {
  const matchId = String(req.params.id);
  if (!getMatchSnapshot(matchId)) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.json({ predictions: getUserPredictions(matchId, req.user!.id) });
});

predictionsRouter.get('/:id/leaderboard', (req, res) => {
  const matchId = String(req.params.id);
  if (!getMatchSnapshot(matchId)) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.json({ leaderboard: getLeaderboard(matchId) });
});

