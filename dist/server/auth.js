import crypto from 'node:crypto';
import { config } from './config.js';
import { getPool } from './db.js';
function base64UrlEncode(input) {
    return Buffer.from(input)
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}
function base64UrlDecode(input) {
    const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
    return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}
export function signToken(user) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const payload = {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        iat: now,
        exp: now + config.jwtExpiresInSeconds,
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const data = `${header}.${encodedPayload}`;
    const signature = base64UrlEncode(crypto.createHmac('sha256', config.jwtSecret).update(data).digest());
    return `${data}.${signature}`;
}
export function verifyToken(token) {
    try {
        const parts = token.split('.');
        if (parts.length !== 3)
            return null;
        const [header, payload, signature] = parts;
        const data = `${header}.${payload}`;
        const expected = base64UrlEncode(crypto.createHmac('sha256', config.jwtSecret).update(data).digest());
        const sigBuf = Buffer.from(signature);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return null;
        }
        const decoded = JSON.parse(base64UrlDecode(payload));
        if (typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
            return null;
        }
        return decoded;
    }
    catch {
        return null;
    }
}
export async function requireAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required' });
        return;
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = verifyToken(token);
    if (!payload) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
    }
    try {
        const { rows } = await getPool().query('SELECT id, email, name, role, created_at FROM users WHERE id = $1', [payload.sub]);
        const row = rows[0];
        if (!row) {
            res.status(401).json({ error: 'User not found' });
            return;
        }
        req.user = {
            id: row.id,
            email: row.email,
            name: row.name,
            role: row.role,
            createdAt: new Date(row.created_at).toISOString(),
        };
        next();
    }
    catch (err) {
        console.error('[auth]', err.message);
        res.status(500).json({ error: 'Database error during authentication' });
    }
}
export function requireRole(role) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        if (req.user.role !== role) {
            res.status(403).json({ error: `Requires ${role} role` });
            return;
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map