import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { UnauthorizedException } from '../../../domain/errors.js';
import type { AuthenticatedRequest } from '../http.helpers.js';

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedBaseUrl: string | undefined;

function getJwks(baseUrl: string) {
  if (!cachedJwks || cachedBaseUrl !== baseUrl) {
    cachedBaseUrl = baseUrl;
    cachedJwks = createRemoteJWKSet(
      new URL(`${baseUrl.replace(/\/+$/, '')}/.well-known/jwks.json`),
    );
  }
  return cachedJwks;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
  if (!baseUrl) {
    next(new UnauthorizedException('Neon Auth is not configured'));
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    next(new UnauthorizedException('Bearer token required'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new UnauthorizedException('Bearer token required'));
    return;
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(baseUrl));
    if (!payload.sub) {
      throw new UnauthorizedException('Token missing subject');
    }
    (req as AuthenticatedRequest).authUser = {
      id: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    };
    next();
  } catch {
    next(new UnauthorizedException('Invalid or expired Neon Auth token'));
  }
}
