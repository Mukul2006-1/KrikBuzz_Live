import { Router } from 'express';
import { answerMatchQuestion } from '../ai.js';
import { getMatchSnapshot } from '../cricket.js';
export const askRouter = Router();
askRouter.post('/:id/ask', async (req, res) => {
    try {
        const matchId = String(req.params.id);
        if (!(await getMatchSnapshot(matchId))) {
            res.status(404).json({ error: 'Match not found' });
            return;
        }
        const { question } = (req.body || {});
        if (typeof question !== 'string' || question.trim().length < 2) {
            res.status(400).json({ error: 'A question string is required' });
            return;
        }
        const result = await answerMatchQuestion(matchId, question.trim());
        res.json(result);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
//# sourceMappingURL=ask.js.map