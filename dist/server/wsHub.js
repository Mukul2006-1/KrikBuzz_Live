import { WebSocketServer, WebSocket } from 'ws';
import { bus } from './bus.js';
import { getMatchBallsSince, getMatchSnapshot } from './cricket.js';
export class WsHub {
    wss;
    rooms = new Map();
    unsubscribeBus;
    pingInterval;
    constructor(server) {
        this.wss = new WebSocketServer({ server, path: '/ws' });
        this.wss.on('connection', (ws, req) => {
            void this.handleConnection(ws, req.url || '/ws');
        });
        this.unsubscribeBus = bus.subscribe((event) => {
            this.dispatchEvent(event);
        });
        this.pingInterval = setInterval(() => {
            for (const clients of this.rooms.values()) {
                for (const client of clients) {
                    if (!client.isAlive) {
                        client.ws.terminate();
                        clients.delete(client);
                        continue;
                    }
                    client.isAlive = false;
                    client.ws.ping();
                }
            }
        }, 25_000);
    }
    safeSend(ws, payload) {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload));
        }
    }
    formatBallMessage(ball, scoreboard) {
        return {
            type: 'ball',
            matchId: ball.matchId,
            seq: ball.seq,
            ball,
            ...(scoreboard ? { scoreboard } : {}),
        };
    }
    async handleConnection(ws, rawUrl) {
        let url;
        try {
            url = new URL(rawUrl, 'http://localhost');
        }
        catch {
            ws.close(1008, 'Invalid URL');
            return;
        }
        const matchId = url.searchParams.get('matchId') || 'demo';
        const sinceParam = url.searchParams.get('since');
        const sinceSeq = sinceParam !== null && /^\d+$/.test(sinceParam.trim()) ? Number(sinceParam.trim()) : 0;
        // Register client IMMEDIATELY as catchingUp so no live events are missed during async DB reads
        const client = {
            ws,
            matchId,
            lastSentSeq: sinceSeq,
            catchingUp: true,
            pendingBalls: [],
            pendingOthers: [],
            isAlive: true,
        };
        let room = this.rooms.get(matchId);
        if (!room) {
            room = new Set();
            this.rooms.set(matchId, room);
        }
        room.add(client);
        ws.on('pong', () => {
            client.isAlive = true;
        });
        ws.on('close', () => {
            room?.delete(client);
            if (room && room.size === 0) {
                this.rooms.delete(matchId);
            }
        });
        ws.on('error', () => {
            room?.delete(client);
        });
        try {
            const snapshot = await getMatchSnapshot(matchId);
            if (!snapshot) {
                room.delete(client);
                ws.close(1008, 'Match not found');
                return;
            }
            // 1. Send current scoreboard snapshot immediately
            this.safeSend(ws, { type: 'snapshot', matchId, scoreboard: snapshot });
            // 2. Replay every missed ball (seq > sinceSeq) strictly in ascending order
            const missedBalls = await getMatchBallsSince(matchId, sinceSeq);
            for (const ball of missedBalls) {
                this.safeSend(ws, this.formatBallMessage(ball));
                if (ball.seq > client.lastSentSeq) {
                    client.lastSentSeq = ball.seq;
                }
            }
            // 3. Flush any live balls that arrived during catch-up, deduplicated by seq
            const sortedPending = client.pendingBalls.sort((a, b) => a.seq - b.seq);
            for (const evt of sortedPending) {
                if (evt.seq > client.lastSentSeq) {
                    this.safeSend(ws, this.formatBallMessage(evt.ball, evt.scoreboard));
                    client.lastSentSeq = evt.seq;
                }
            }
            client.pendingBalls = [];
            // 4. Flush any other queued events (commentary, chat, leaderboard, summary)
            for (const evt of client.pendingOthers) {
                this.safeSend(ws, evt);
            }
            client.pendingOthers = [];
            client.catchingUp = false;
            // Inform client catch-up is done
            this.safeSend(ws, { type: 'caught_up', matchId, lastSeq: client.lastSentSeq });
        }
        catch (err) {
            console.error('[ws catch-up]', err.message);
            room.delete(client);
            ws.close(1011, 'Internal server error');
        }
    }
    dispatchEvent(event) {
        const room = this.rooms.get(event.matchId);
        if (!room || room.size === 0)
            return;
        for (const client of room) {
            if (client.ws.readyState !== WebSocket.OPEN) {
                room.delete(client);
                continue;
            }
            if (client.catchingUp) {
                if (event.type === 'ball') {
                    client.pendingBalls.push(event);
                }
                else {
                    client.pendingOthers.push(event);
                }
                continue;
            }
            if (event.type === 'ball') {
                if (event.seq > client.lastSentSeq) {
                    this.safeSend(client.ws, this.formatBallMessage(event.ball, event.scoreboard));
                    client.lastSentSeq = event.seq;
                }
            }
            else {
                this.safeSend(client.ws, event);
            }
        }
    }
    close() {
        clearInterval(this.pingInterval);
        this.unsubscribeBus();
        for (const clients of this.rooms.values()) {
            for (const client of clients) {
                client.ws.terminate();
            }
            clients.clear();
        }
        this.rooms.clear();
        this.wss.close();
    }
}
//# sourceMappingURL=wsHub.js.map