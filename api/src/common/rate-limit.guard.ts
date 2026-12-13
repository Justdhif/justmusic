import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs = 60_000;
  private readonly maxRequests = 120;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const current = this.buckets.get(key);

    if (!current || now >= current.resetAt) {
      // shortcut: in-memory per-IP map; use Redis for multi-instance scaling
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      res.setHeader?.('X-RateLimit-Limit', String(this.maxRequests));
      res.setHeader?.('X-RateLimit-Remaining', String(this.maxRequests - 1));
      return true;
    }

    if (current.count >= this.maxRequests) {
      throw new HttpException('Rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }

    current.count += 1;
    res.setHeader?.('X-RateLimit-Limit', String(this.maxRequests));
    res.setHeader?.(
      'X-RateLimit-Remaining',
      String(Math.max(0, this.maxRequests - current.count)),
    );
    return true;
  }
}
