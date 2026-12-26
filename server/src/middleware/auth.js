import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

function b64urlEncode(buf) {
  return Buffer.from(buf).toString('base64url');
}

function b64urlDecode(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

export function signSessionToken(user, ttlSeconds = 60 * 60 * 24 * 7) {
  const header = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const sid = crypto.randomBytes(12).toString('hex');
  const payload = b64urlEncode(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      sid,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    })
  );
  const sig = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(b64urlDecode(payload));
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : null;
    const cookieToken = req.cookies?.[env.cookieName];
    const token = bearer || cookieToken;
    const decoded = verifySessionToken(token);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const rows = await query(
      'SELECT id, email, full_name, role, created_at FROM users WHERE id = ? LIMIT 1',
      [decoded.sub]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'User session no longer valid' });
    }
    req.user = rows[0];
    req.sessionId = decoded.sid || `user-${rows[0].id}`;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator role required' });
  }
  next();
}
