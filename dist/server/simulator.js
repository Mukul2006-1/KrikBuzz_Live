import { config } from './config.js';
import { bus } from './bus.js';
import { getMatchSnapshot, pickRandomDelivery, recordBall, saveBallCommentary, saveInningsSummary, startNextCycle, } from './cricket.js';
import { generateBallCommentary, generateInningsSummary } from './ai.js';
import { getLeaderboard } from './predictions.js';
/**
 * Ingests a delivery, fans it out immediately over WS (< 1s), and triggers non-blocking AI commentary & summaries.
 */
export async function processDelivery(matchId, input) {
    const result = await recordBall(matchId, input ?? pickRandomDelivery());
    // 1. Immediately publish live ball to WebSocket hub (NEVER blocked by LLM calls)
    await bus.publish({
        type: 'ball',
        matchId,
        seq: result.ball.seq,
        ball: result.ball,
        scoreboard: result.scoreboard,
    });
    // 2. If predictions were scored at end of over, broadcast updated leaderboard
    if (result.overScoredPredictions) {
        const leaderboard = await getLeaderboard(matchId);
        await bus.publish({
            type: 'leaderboard',
            matchId,
            leaderboard,
        });
    }
    // 3. Fire-and-forget AI commentary (strictly non-blocking)
    void (async () => {
        try {
            const commentary = await generateBallCommentary(result.ball);
            if (isShuttingDown)
                return;
            await saveBallCommentary(matchId, result.ball.seq, commentary);
            if (isShuttingDown)
                return;
            await bus.publish({
                type: 'commentary',
                matchId,
                seq: result.ball.seq,
                commentary,
            });
        }
        catch (err) {
            if (!isShuttingDown) {
                console.error('[ai commentary]', err.message);
            }
        }
    })();
    // 4. Fire-and-forget G2 AI innings summary when an innings ends
    if (result.inningsEnded !== null) {
        const endedInnings = result.inningsEnded;
        void (async () => {
            try {
                const summary = await generateInningsSummary(matchId, endedInnings);
                if (isShuttingDown)
                    return;
                if (summary) {
                    await saveInningsSummary(matchId, summary);
                    if (isShuttingDown)
                        return;
                    await bus.publish({
                        type: 'innings_summary',
                        matchId,
                        summary,
                    });
                }
            }
            catch (err) {
                if (!isShuttingDown) {
                    console.error('[ai summary]', err.message);
                }
            }
        })();
    }
    return result;
}
let simulatorTimer = null;
let resetCooldownTicks = 0;
let isShuttingDown = false;
export function startDemoSimulator() {
    if (!config.simulatorEnabled || simulatorTimer)
        return;
    isShuttingDown = false;
    console.log(`[simulator] Starting always-live demo match loop (interval ${config.simulatorIntervalMs}ms)`);
    simulatorTimer = setInterval(async () => {
        try {
            const snapshot = await getMatchSnapshot('demo');
            if (!snapshot)
                return;
            if (snapshot.status === 'completed') {
                resetCooldownTicks += 1;
                // Brief 2-tick pause (~5s) so fans can read the innings summary before next loop starts
                if (resetCooldownTicks >= 2) {
                    resetCooldownTicks = 0;
                    const resetScoreboard = await startNextCycle('demo');
                    await bus.publish({
                        type: 'match_reset',
                        matchId: 'demo',
                        scoreboard: resetScoreboard,
                    });
                }
                return;
            }
            await processDelivery('demo');
        }
        catch (err) {
            console.error('[simulator]', err.message);
        }
    }, config.simulatorIntervalMs);
}
export function stopDemoSimulator() {
    isShuttingDown = true;
    if (simulatorTimer) {
        clearInterval(simulatorTimer);
        simulatorTimer = null;
    }
}
//# sourceMappingURL=simulator.js.map