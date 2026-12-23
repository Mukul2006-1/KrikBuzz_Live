import { EventEmitter } from 'node:events';
import { createClient, type RedisClientType } from 'redis';
import { config } from './config.js';
import type { BusEvent } from './types.js';

type Listener = (event: BusEvent) => void;

const CHANNEL = 'krikbuzz:events';

class EventBus {
  private emitter = new EventEmitter();
  private pubClient: RedisClientType | null = null;
  private subClient: RedisClientType | null = null;
  private useRedis = false;

  constructor() {
    this.emitter.setMaxListeners(1000);
  }

  async init(): Promise<void> {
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
          const event = JSON.parse(raw) as BusEvent;
          this.emitter.emit(CHANNEL, event);
        } catch {
          // ignore malformed messages
        }
      });
      this.useRedis = true;
      console.log(`[bus] Redis pub/sub enabled (${config.redisUrl})`);
    } catch (err) {
      console.warn('[bus] Redis unavailable, falling back to in-process bus:', (err as Error).message);
      this.useRedis = false;
    }
  }

  async publish(event: BusEvent): Promise<void> {
    if (this.useRedis && this.pubClient) {
      try {
        await this.pubClient.publish(CHANNEL, JSON.stringify(event));
        return;
      } catch (err) {
        console.warn('[bus] Redis publish failed, emitting locally:', (err as Error).message);
      }
    }
    this.emitter.emit(CHANNEL, event);
  }

  subscribe(listener: Listener): () => void {
    this.emitter.on(CHANNEL, listener);
    return () => {
      this.emitter.off(CHANNEL, listener);
    };
  }

  async close(): Promise<void> {
    if (this.subClient) {
      await this.subClient.quit().catch(() => {});
      this.subClient = null;
    }
    if (this.pubClient) {
      await this.pubClient.quit().catch(() => {});
      this.pubClient = null;
    }
    this.useRedis = false;
  }
}

export const bus = new EventBus();

