/**
 * Sliding window rate limiter for chat: 5 messages per 10 seconds per user per match.
 */
export class SlidingWindowRateLimiter {
    maxRequests;
    windowMs;
    hits = new Map();
    constructor(maxRequests, windowMs) {
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
    }
    check(key) {
        const now = Date.now();
        const cutoff = now - this.windowMs;
        const timestamps = (this.hits.get(key) || []).filter((t) => t > cutoff);
        if (timestamps.length >= this.maxRequests) {
            const oldest = timestamps[0];
            const retryAfterMs = Math.max(100, oldest + this.windowMs - now);
            this.hits.set(key, timestamps);
            return { allowed: false, retryAfterMs, remaining: 0 };
        }
        timestamps.push(now);
        this.hits.set(key, timestamps);
        return {
            allowed: true,
            retryAfterMs: 0,
            remaining: Math.max(0, this.maxRequests - timestamps.length),
        };
    }
    reset(key) {
        if (key) {
            this.hits.delete(key);
        }
        else {
            this.hits.clear();
        }
    }
}
export const chatRateLimiter = new SlidingWindowRateLimiter(5, 10_000);
//# sourceMappingURL=rateLimit.js.map