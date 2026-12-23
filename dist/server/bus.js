import { EventEmitter } from 'node:events';
import { createClient } from 'redis';
import { config } from './config.js';
const CHANNEL = 'krikbuzz:events';
class EventBus {
    emitter = new EventEmitter();
    pubClient = null;
    subClient = null;
    useRedis = false;
    constructor() {
        this.emitter.setMaxListeners(1000);
    }
    async init() {
        if (!config.redisUrl) {
            return;
        }
        try {
            this.pubClient = createClient({ url: config.redisUrl });
            this.subClient = this.pubClient.duplicate();
            this.pubClient.on('error', (err) => console.error('[redis pub]', err.message));
            this.subClient.on('error', (err) => console.error('[redis sub]', err.message));
            await Promise.all([this.pubClient.connect(), this.subClient.connect()]);
            await this.subClient.subscribe(CHANNEL, (raw) => {
                try {
                    const event = JSON.parse(raw);
                    this.emitter.emit(CHANNEL, event);
                }
                catch {
                    // ignore malformed messages
                }
            });
            this.useRedis = true;
            console.log(`[bus] Redis pub/sub enabled (${config.redisUrl})`);
        }
        catch (err) {
            console.warn('[bus] Redis unavailable, falling back to in-process bus:', err.message);
            this.useRedis = false;
        }
    }
    async publish(event) {
        if (this.useRedis && this.pubClient) {
            try {
                await this.pubClient.publish(CHANNEL, JSON.stringify(event));
                return;
            }
            catch (err) {
                console.warn('[bus] Redis publish failed, emitting locally:', err.message);
            }
        }
        this.emitter.emit(CHANNEL, event);
    }
    subscribe(listener) {
        this.emitter.on(CHANNEL, listener);
        return () => {
            this.emitter.off(CHANNEL, listener);
        };
    }
    async close() {
        if (this.subClient) {
            await this.subClient.quit().catch(() => { });
            this.subClient = null;
        }
        if (this.pubClient) {
            await this.pubClient.quit().catch(() => { });
            this.pubClient = null;
        }
        this.useRedis = false;
    }
}
export const bus = new EventBus();
//# sourceMappingURL=bus.js.map