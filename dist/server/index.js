import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { getDb, closeDb } from './db.js';
import { bus } from './bus.js';
import { WsHub } from './wsHub.js';
import { startDemoSimulator, stopDemoSimulator } from './simulator.js';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';
import { predictionsRouter } from './routes/predictions.js';
import { chatRouter } from './routes/chat.js';
import { askRouter } from './routes/ask.js';
export function createApp() {
    getDb();
    const app = express();
    app.use(cors());
    app.use(express.json({ limit: '256kb' }));
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok' });
    });
    app.use('/api/auth', authRouter);
    app.use('/api/matches', matchesRouter);
    app.use('/api/matches', predictionsRouter);
    app.use('/api/matches', chatRouter);
    app.use('/api/matches', askRouter);
    // Serve built React client in production
    const clientDist = path.resolve(process.cwd(), 'dist/client');
    if (fs.existsSync(clientDist)) {
        app.use(express.static(clientDist));
        app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
            res.sendFile(path.join(clientDist, 'index.html'));
        });
    }
    return app;
}
export async function startServer(port = config.port) {
    await bus.init();
    const app = createApp();
    const server = http.createServer(app);
    const wsHub = new WsHub(server);
    await new Promise((resolve) => {
        server.listen(port, () => resolve());
    });
    startDemoSimulator();
    console.log(`[krikbuzz] Server listening on http://localhost:${port}`);
    console.log(`[krikbuzz] WebSocket endpoint ws://localhost:${port}/ws?matchId=demo&since=0`);
    const shutdown = async () => {
        stopDemoSimulator();
        wsHub.close();
        await bus.close();
        server.close();
        closeDb();
    };
    return { server, app, wsHub, shutdown };
}
// Only auto-start when run directly as main module
const isDirectRun = process.argv[1] &&
    (path.resolve(process.argv[1]).endsWith(path.join('server', 'src', 'index.ts')) ||
        path.resolve(process.argv[1]).endsWith(path.join('dist', 'server', 'index.js')));
if (isDirectRun) {
    startServer().then(({ shutdown }) => {
        process.on('SIGINT', async () => {
            await shutdown();
            process.exit(0);
        });
        process.on('SIGTERM', async () => {
            await shutdown();
            process.exit(0);
        });
    });
}
//# sourceMappingURL=index.js.map