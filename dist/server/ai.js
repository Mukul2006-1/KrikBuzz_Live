import { config } from './config.js';
import { getMatchAnalytics } from './cricket.js';
async function callLlm(systemPrompt, userPrompt, maxTokens = 160) {
    try {
        if (config.geminiApiKey) {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: systemPrompt }] },
                    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2 },
                }),
                signal: AbortSignal.timeout(4000),
            });
            if (res.ok) {
                const data = (await res.json());
                const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                if (text)
                    return { text, provider: 'gemini' };
            }
        }
        if (config.groqApiKey) {
            const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${config.groqApiKey}`,
                },
                body: JSON.stringify({
                    model: config.groqModel,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt },
                    ],
                    max_tokens: maxTokens,
                    temperature: 0.2,
                }),
                signal: AbortSignal.timeout(4000),
            });
            if (res.ok) {
                const data = (await res.json());
                const text = data.choices?.[0]?.message?.content?.trim();
                if (text)
                    return { text, provider: 'groq' };
            }
        }
        if (config.openRouterApiKey) {
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${config.openRouterApiKey}`,
                },
                body: JSON.stringify({
                    model: config.openRouterModel,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt },
                    ],
                    max_tokens: maxTokens,
                    temperature: 0.2,
                }),
                signal: AbortSignal.timeout(4000),
            });
            if (res.ok) {
                const data = (await res.json());
                const text = data.choices?.[0]?.message?.content?.trim();
                if (text)
                    return { text, provider: 'openrouter' };
            }
        }
    }
    catch {
        // Graceful fallback below
    }
    return null;
}
/**
 * (a) One line of AI commentary generated strictly from ball data only.
 */
export async function generateBallCommentary(ball) {
    const payload = {
        over: ball.displayOver,
        batter: ball.batter,
        bowler: ball.bowler,
        runsBatter: ball.runsBatter,
        extras: ball.extras,
        extraType: ball.extraType,
        totalRuns: ball.totalRuns,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        dismissedBatter: ball.dismissedBatter,
    };
    const llm = await callLlm('You are a crisp cricket commentator. Write exactly ONE short exciting commentary sentence using ONLY the provided ball JSON facts. Do not invent fielders, stadium details, speeds, or numbers not present in the JSON.', JSON.stringify(payload), 80);
    if (llm?.text)
        return llm.text.replace(/\s+/g, ' ').trim();
    // Deterministic grounded fallback strictly from ball data
    if (ball.isWicket) {
        return `WICKET! ${ball.dismissedBatter || ball.batter} is ${ball.wicketType || 'out'} off ${ball.bowler} at ${ball.displayOver}.`;
    }
    if (ball.extraType === 'wide') {
        return `Wide ball from ${ball.bowler} at ${ball.displayOver}, ${ball.totalRuns} extra${ball.totalRuns > 1 ? 's' : ''} added to the total.`;
    }
    if (ball.extraType === 'no-ball') {
        return `No-ball by ${ball.bowler} at ${ball.displayOver}! ${ball.totalRuns} run${ball.totalRuns > 1 ? 's' : ''} come off the delivery.`;
    }
    if (ball.runsBatter === 6) {
        return `SIX! ${ball.batter} sends ${ball.bowler} all the way for 6 at ${ball.displayOver}.`;
    }
    if (ball.runsBatter === 4) {
        return `FOUR! ${ball.batter} strikes ${ball.bowler} for a boundary at ${ball.displayOver}.`;
    }
    if (ball.runsBatter === 0 && ball.extras === 0) {
        return `Dot ball — ${ball.bowler} keeps ${ball.batter} quiet at ${ball.displayOver}.`;
    }
    return `${ball.batter} picks up ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} off ${ball.bowler} at ${ball.displayOver}.`;
}
// Fast local abuse / profanity / threat / hate-speech detector
const ABUSIVE_PATTERNS = [
    /\b(fuck|fucking|fucked|fucker|shit|bullshit|bitch|asshole|bastard|dickhead|cunt|motherfucker|slut|whore)\b/i,
    /\b(idiot|moron|stupid|dumbass|loser|trash|scumbag|pathetic)\b/i,
    /\b(kill yourself|kys|go die|i will kill you|die bitch|murder you|beat you up)\b/i,
    /\b(chutiya|madarchod|behenchod|bhosdike|harami|randi|gandu|kamina)\b/i,
];
export async function moderateChatMessage(text) {
    const normalized = text.trim();
    if (!normalized) {
        return { allowed: false, reason: 'Message cannot be empty' };
    }
    for (const pattern of ABUSIVE_PATTERNS) {
        if (pattern.test(normalized)) {
            return {
                allowed: false,
                reason: 'Message blocked by AI moderation for abusive or disrespectful language.',
            };
        }
    }
    // Optional LLM moderation pass when a provider key is configured
    if (config.geminiApiKey || config.groqApiKey || config.openRouterApiKey) {
        const llm = await callLlm('You are a strict sports chat moderator. Reply ONLY with "ALLOW" or "BLOCK: <short reason>". Block insults, slurs, harassment, threats, hate speech, or spam abuse. Allow normal cricket banter and cheering.', `Message: "${normalized}"`, 40);
        if (llm?.text.toUpperCase().startsWith('BLOCK')) {
            const reason = llm.text.split(':').slice(1).join(':').trim() ||
                'Message blocked by AI moderation policy.';
            return { allowed: false, reason };
        }
    }
    return { allowed: true };
}
/**
 * (b) Grounded "Ask the match" — answers strictly from stored DB stats, refuses unanswerable questions.
 */
export async function answerMatchQuestion(matchId, question) {
    const analytics = await getMatchAnalytics(matchId);
    if (!analytics) {
        return { answer: 'Match not found in the database.', grounded: false };
    }
    const q = question.toLowerCase().trim();
    // Explicitly refuse questions about facts outside match ball data
    const outOfScopePatterns = [
        /\b(weather|rain|temperature|forecast|humidity|pitch report|wind)\b/,
        /\b(salary|net worth|contract|auction price|wife|girlfriend|age|birthday|height)\b/,
        /\b(1983|2011|2007|2023|world cup|ipl trophy|history|last year|yesterday|tomorrow)\b/,
        /\b(who will win|predict|guarantee|betting|odds|rigged|fixed)\b/,
        /\b(president|prime minister|stock|bitcoin|recipe|movie|capital of|umpire name|stadium capacity)\b/,
    ];
    if (outOfScopePatterns.some((p) => p.test(q))) {
        return {
            answer: "I can only answer questions from this match's stored ball-by-ball data. I cannot answer that because that information is not in the match data.",
            grounded: false,
        };
    }
    const { snapshot, topScorers, topBowlers, totalFours, totalSixes, totalWickets, totalExtras } = analytics;
    const factContext = {
        matchTitle: snapshot.title,
        status: snapshot.status,
        currentInnings: snapshot.currentInnings,
        battingTeam: snapshot.battingTeam,
        bowlingTeam: snapshot.bowlingTeam,
        score: `${snapshot.runs}/${snapshot.wickets}`,
        overs: snapshot.overs,
        runRate: snapshot.runRate,
        target: snapshot.target,
        requiredRuns: snapshot.requiredRuns,
        ballsRemaining: snapshot.ballsRemaining,
        requiredRunRate: snapshot.requiredRunRate,
        totalFours,
        totalSixes,
        totalWickets,
        totalExtras,
        topScorers: topScorers.slice(0, 5),
        topBowlers: topBowlers.slice(0, 5),
        innings1: {
            team: analytics.innings1.battingTeam,
            runs: analytics.innings1.runs,
            wickets: analytics.innings1.wickets,
            overs: analytics.innings1.oversString,
            runRate: analytics.innings1.runRate,
        },
        innings2: {
            team: analytics.innings2.battingTeam,
            runs: analytics.innings2.runs,
            wickets: analytics.innings2.wickets,
            overs: analytics.innings2.oversString,
            runRate: analytics.innings2.runRate,
        },
        lastBall: analytics.lastBall
            ? {
                over: analytics.lastBall.displayOver,
                batter: analytics.lastBall.batter,
                bowler: analytics.lastBall.bowler,
                totalRuns: analytics.lastBall.totalRuns,
                isWicket: analytics.lastBall.isWicket,
            }
            : null,
    };
    if (analytics.totalBallsRecorded === 0) {
        return {
            answer: 'No deliveries have been recorded in the current match cycle yet.',
            grounded: true,
        };
    }
    // Try LLM with strict anti-hallucination prompt if configured
    const llm = await callLlm('You are Krikbuzz Live "Ask the match". Answer the user question using ONLY the JSON match data provided. NEVER invent any number, player, or fact not in the JSON. If the data cannot answer the question, explicitly say you cannot answer it from the match data.', `Match data JSON:\n${JSON.stringify(factContext)}\n\nQuestion: ${question}`, 160);
    if (llm?.text) {
        return { answer: llm.text, grounded: true };
    }
    // Grounded deterministic Q&A directly from DB aggregates
    if (/(top\s*scorer|highest\s*scorer|most\s*runs|leading\s*scorer|best\s*bat)/.test(q)) {
        const top = topScorers[0];
        if (!top)
            return { answer: 'No batting data is recorded yet.', grounded: true };
        return {
            answer: `The top scorer so far is ${top.name} with ${top.runs} runs off ${top.balls} ball${top.balls === 1 ? '' : 's'} (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate}).`,
            grounded: true,
        };
    }
    if (/(best\s*bowler|most\s*wickets|top\s*wicket|leading\s*wicket|bowling)/.test(q)) {
        const bw = topBowlers[0];
        if (!bw)
            return { answer: 'No bowling data is recorded yet.', grounded: true };
        return {
            answer: `The leading wicket-taker is ${bw.name} with ${bw.wickets} wicket${bw.wickets === 1 ? '' : 's'} for ${bw.runs} runs in ${bw.overs} overs (economy ${bw.economy}).`,
            grounded: true,
        };
    }
    if (/(score|runs|wickets|overs|status|batting)/.test(q) && !/(six|four|boundar|extra|last ball)/.test(q)) {
        const targetBit = snapshot.target !== null
            ? ` Target is ${snapshot.target}; ${snapshot.requiredRuns} needed off ${snapshot.ballsRemaining} balls.`
            : '';
        return {
            answer: `${snapshot.battingTeam} are ${snapshot.runs}/${snapshot.wickets} in ${snapshot.overs} overs (run rate ${snapshot.runRate}).${targetBit}`,
            grounded: true,
        };
    }
    if (/(run\s*rate|crr|rrr|required)/.test(q)) {
        if (snapshot.target !== null && snapshot.requiredRunRate !== null) {
            return {
                answer: `Current run rate is ${snapshot.runRate}. Required run rate is ${snapshot.requiredRunRate} (${snapshot.requiredRuns} runs needed from ${snapshot.ballsRemaining} balls).`,
                grounded: true,
            };
        }
        return {
            answer: `Current run rate for ${snapshot.battingTeam} is ${snapshot.runRate} (${snapshot.runs}/${snapshot.wickets} in ${snapshot.overs} overs).`,
            grounded: true,
        };
    }
    if (/(six|four|boundar)/.test(q)) {
        return {
            answer: `There have been ${totalFours} fours and ${totalSixes} sixes recorded so far in this match (${totalFours + totalSixes} boundaries total).`,
            grounded: true,
        };
    }
    if (/(extra|wide|no\s*ball)/.test(q)) {
        return {
            answer: `There have been ${totalExtras} extra runs conceded so far in this match.`,
            grounded: true,
        };
    }
    if (/(last\s*ball|recent|previous)/.test(q) && analytics.lastBall) {
        const lb = analytics.lastBall;
        return {
            answer: `Last delivery (${lb.displayOver}): ${lb.bowler} to ${lb.batter} — ${lb.isWicket ? `WICKET (${lb.wicketType || 'out'})` : `${lb.totalRuns} run${lb.totalRuns === 1 ? '' : 's'}`}.`,
            grounded: true,
        };
    }
    if (/(target|chase|need)/.test(q)) {
        if (snapshot.target === null) {
            return {
                answer: `It is still the first innings (${snapshot.battingTeam} are ${snapshot.runs}/${snapshot.wickets} in ${snapshot.overs} overs), so no target has been set yet.`,
                grounded: true,
            };
        }
        return {
            answer: `The target is ${snapshot.target}. ${snapshot.battingTeam} need ${snapshot.requiredRuns} more run${snapshot.requiredRuns === 1 ? '' : 's'} from ${snapshot.ballsRemaining} ball${snapshot.ballsRemaining === 1 ? '' : 's'}.`,
            grounded: true,
        };
    }
    // Honest refusal for anything ambiguous or unsupported by the stored data
    return {
        answer: 'I can only answer questions backed by the stored match statistics (score, run rate, target, top scorer, bowling figures, boundaries, extras, and last ball). I do not have data to answer that specific question.',
        grounded: false,
    };
}
/**
 * G2: Generates an AI innings summary with 3 highlights when an innings concludes.
 */
export async function generateInningsSummary(matchId, innings) {
    const analytics = await getMatchAnalytics(matchId);
    if (!analytics)
        return null;
    const inn = innings === 1 ? analytics.innings1 : analytics.innings2;
    const topBat = [...inn.batters].sort((a, b) => b.runs - a.runs)[0];
    const topBowl = [...inn.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
    const fours = inn.batters.reduce((s, b) => s + b.fours, 0);
    const sixes = inn.batters.reduce((s, b) => s + b.sixes, 0);
    const fallbackHighlights = [
        `${inn.battingTeam} finished on ${inn.runs}/${inn.wickets} in ${inn.oversString} overs (RR ${inn.runRate}).`,
        topBat
            ? `Top knock: ${topBat.name} scored ${topBat.runs} off ${topBat.balls} balls (${topBat.fours}×4, ${topBat.sixes}×6).`
            : `Boundary tally: ${fours} fours and ${sixes} sixes in the innings.`,
        topBowl
            ? `Standout bowler: ${topBowl.name} returned ${topBowl.wickets}/${topBowl.runs} in ${topBowl.overs} overs.`
            : `Total of ${inn.wickets} wickets fell across ${inn.oversString} overs.`,
    ];
    const llm = await callLlm('Summarize this cricket innings in exactly 3 short bullet highlights using ONLY the provided numbers. Return 3 lines separated by newlines without numbering.', JSON.stringify({
        innings,
        team: inn.battingTeam,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: inn.oversString,
        runRate: inn.runRate,
        topBatter: topBat || null,
        topBowler: topBowl || null,
        fours,
        sixes,
    }), 150);
    let highlights = fallbackHighlights;
    if (llm?.text) {
        const lines = llm.text
            .split('\n')
            .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
            .filter(Boolean)
            .slice(0, 3);
        if (lines.length === 3) {
            highlights = lines;
        }
    }
    return {
        innings,
        battingTeam: inn.battingTeam,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: inn.oversString,
        highlights,
        generatedAt: new Date().toISOString(),
    };
}
//# sourceMappingURL=ai.js.map