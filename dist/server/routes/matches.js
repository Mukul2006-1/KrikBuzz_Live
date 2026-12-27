import { Router } from 'express';
import { requireAuth, requireRole } from '../auth.js';
import { getAllMatches, getMatchAnalytics, getMatchBallsSince, getMatchSnapshot, startNextCycle, } from '../cricket.js';
import { bus } from '../bus.js';
import { processDelivery } from '../simulator.js';
export const matchesRouter = Router();
matchesRouter.get('/', async (_req, res) => {
    try {
        res.json({ matches: await getAllMatches() });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
matchesRouter.get('/:id', async (req, res) => {
    try {
        const snapshot = await getMatchSnapshot(String(req.params.id));
        if (!snapshot) {
            res.status(404).json({ error: 'Match not found' });
            return;
        }
        res.json({ match: snapshot });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
matchesRouter.get('/:id/analytics', async (req, res) => {
    try {
        const analytics = await getMatchAnalytics(String(req.params.id));
        if (!analytics) {
            res.status(404).json({ error: 'Match not found' });
            return;
        }
        res.json(analytics);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
matchesRouter.get('/:id/balls', async (req, res) => {
    try {
        const matchId = String(req.params.id);
        const snapshot = await getMatchSnapshot(matchId);
        if (!snapshot) {
            res.status(404).json({ error: 'Match not found' });
            return;
        }
        const sinceRaw = req.query.since;
        let since = 0;
        if (typeof sinceRaw === 'string' && sinceRaw.trim() !== '') {
            const parsed = Number(sinceRaw);
            if (!Number.isFinite(parsed) || parsed < 0) {
                res.status(400).json({ error: 'since must be a non-negative integer' });
                return;
            }
            since = Math.floor(parsed);
        }
        const balls = await getMatchBallsSince(matchId, since);
        res.json({ balls });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
matchesRouter.post('/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
    const matchId = String(req.params.id);
    try {
        let snapshot = await getMatchSnapshot(matchId);
        if (!snapshot) {
            res.status(404).json({ error: 'Match not found' });
            return;
        }
        if (snapshot.status === 'completed') {
            snapshot = await startNextCycle(matchId);
            await bus.publish({
                type: 'match_reset',
                matchId,
                scoreboard: snapshot,
            });
        }
        const body = (req.body || {});
        let input;
        if (body.runsBatter !== undefined ||
            body.runs !== undefined ||
            body.extraType !== undefined ||
            body.isWicket !== undefined ||
            body.batter !== undefined ||
            body.bowler !== undefined) {
            input = {
                batter: typeof body.batter === 'string' ? body.batter : undefined,
                bowler: typeof body.bowler === 'string' ? body.bowler : undefined,
                runsBatter: typeof body.runsBatter === 'number'
                    ? body.runsBatter
                    : typeof body.runs === 'number'
                        ? body.runs
                        : 0,
                extras: typeof body.extras === 'number' ? body.extras : undefined,
                extraType: body.extraType ?? null,
                isWicket: Boolean(body.isWicket),
                wicketType: typeof body.wicketType === 'string' ? body.wicketType : undefined,
                dismissedBatter: typeof body.dismissedBatter === 'string' ? body.dismissedBatter : undefined,
            };
        }
        const result = await processDelivery(matchId, input);
        res.status(200).json({
            ball: result.ball,
            scoreboard: result.scoreboard,
            overCompleted: result.overCompleted,
            inningsEnded: result.inningsEnded,
            matchCompleted: result.matchCompleted,
        });
    }
    catch (err) {
        res.status(409).json({ error: err.message });
    }
});
//# sourceMappingURL=matches.js.map