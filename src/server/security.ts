import crypto from 'node:crypto';
import path from 'node:path';
import { NextFunction, Request, Response } from 'express';

// Ephemeral fallback secret if SESSION_SECRET is unset (never hardcoded, stays server-side)
const RUNTIME_PERIPHERY_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(val, depth + 1);
  }
  return clean;
}

export function sanitizeJsonBodyMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  next();
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WEBHOOK_EXEMPT_PREFIXES = [
  '/api/payments/moncash/callback',
  '/api/payments/moncash/alert',
  '/api/payments/tranzak/webhook',
];

export function csrfOriginGuardMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }
  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }
  if (WEBHOOK_EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    next();
    return;
  }

  const hasBearer = String(req.headers.authorization || '').startsWith('Bearer ');
  const hasSessionCookie = String(req.headers.cookie || '').includes('influ_session=');
  if (hasBearer || !hasSessionCookie) {
    next();
    return;
  }

  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const originRaw = String(req.headers.origin || '').trim();
  const refererRaw = String(req.headers.referer || '').trim();

  if (originRaw) {
    try {
      const originHost = new URL(originRaw).host.toLowerCase();
      if (expectedHost && originHost === expectedHost) {
        next();
        return;
      }
    } catch {
      // fall through
    }
    res.status(403).json({ error: 'Cross-site request blocked by INFLU security guard.' });
    return;
  }

  if (refererRaw) {
    try {
      const refHost = new URL(refererRaw).host.toLowerCase();
      if (expectedHost && refHost === expectedHost) {
        next();
        return;
      }
    } catch {
      // fall through
    }
    res.status(403).json({ error: 'Cross-site referer blocked by INFLU security guard.' });
    return;
  }

  if (String(req.headers['x-requested-with'] || '').trim() === 'XMLHttpRequest') {
    next();
    return;
  }

  res.status(403).json({ error: 'Missing same-origin verification header.' });
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message: string;
  keyFn?: (req: Request) => string;
}) {
  const buckets = new Map<string, RateBucket>();

  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) {
        buckets.delete(k);
      }
    }
  }, Math.max(30_000, options.windowMs)).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const rawKey = options.keyFn
      ? options.keyFn(req)
      : extractClientIp(req) || 'unknown';
    const key = `${req.path}:${rawKey}`;
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (existing.count >= options.max) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({ error: options.message });
      return;
    }
    existing.count += 1;
    next();
  };
}

export function extractClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  const raw = fwd || req.socket?.remoteAddress || req.ip || '';
  return raw.replace(/^::ffff:/, '').trim();
}

export function computeNetworkPeripheryHash(req: Request): string {
  const ip = extractClientIp(req);
  if (!ip) return '';
  let subnet = ip;
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      subnet = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  } else if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    subnet = `${parts.slice(0, 3).join(':')}::/48`;
  }
  return crypto
    .createHmac('sha256', RUNTIME_PERIPHERY_SECRET)
    .update(`periphery:${subnet}`)
    .digest('hex')
    .slice(0, 24);
}

export function resolveUploadPathSafely(uploadsDir: string, requestedName: string): string | null {
  const safeBase = path.basename(String(requestedName || '').trim());
  if (!safeBase || safeBase === '.' || safeBase === '..' || !/^[A-Za-z0-9._-]+$/.test(safeBase)) {
    return null;
  }
  const baseResolved = path.resolve(uploadsDir);
  const fullResolved = path.resolve(baseResolved, safeBase);
  if (!fullResolved.startsWith(baseResolved + path.sep)) {
    return null;
  }
  return fullResolved;
}

export function timingSafeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
