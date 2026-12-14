import type { RequestHandler } from 'express';
import { AppError } from '../../../domain/errors.js';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const windowMs = 60_000;
const maxRequests = 120;

export const rateLimit: RequestHandler = (req, res, next) => {
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || now >= current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
    next();
    return;
  }

  if (current.count >= maxRequests) {
    next(new AppError(429, 'Rate limit exceeded', 'Too Many Requests'));
    return;
  }

  current.count += 1;
  res.setHeader('X-RateLimit-Limit', String(maxRequests));
  res.setHeader(
    'X-RateLimit-Remaining',
    String(Math.max(0, maxRequests - current.count)),
  );
  next();
};
